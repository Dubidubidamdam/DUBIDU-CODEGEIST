// LLM gateway — FREE providers first (replaces the paid-only Anthropic setup).
//
// Doobie chat & AI smart-matching call `llmChat()`. Providers are tried in order and the first one
// that answers wins; when none is configured (or all fail) callers fall back to their rule-based /
// template answers, so the app never breaks.
//
//   AI_PROVIDER   groq | gemini | openrouter | ollama | anthropic   (empty = auto from keys)
//   GROQ_API_KEY        free tier, Llama 3.3 70B, very fast        https://console.groq.com/keys
//   GEMINI_API_KEY      free tier, Gemini 2.5 Flash                 https://aistudio.google.com/apikey
//   OPENROUTER_API_KEY  free ":free" models                         https://openrouter.ai/keys
//   OLLAMA (local)      AI_PROVIDER=ollama, AI_BASE_URL=http://localhost:11434/v1
//   ANTHROPIC_API_KEY   paid, kept as optional last option
//
// All free providers expose the OpenAI-compatible /chat/completions API, so no extra SDK is needed.
// Data sent never contains names or contacts (see callers).
import { config } from "../config.js";
import { aiClient } from "./ai.js";

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type Provider = "groq" | "gemini" | "openrouter" | "ollama" | "anthropic";

const PRESETS: Record<Exclude<Provider, "anthropic">, { baseUrl: string; model: string; key: () => string | undefined }> = {
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", key: () => process.env.GROQ_API_KEY },
  gemini: { baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash", key: () => process.env.GEMINI_API_KEY },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free", key: () => process.env.OPENROUTER_API_KEY },
  ollama: { baseUrl: "http://localhost:11434/v1", model: "llama3.1", key: () => "ollama" },
};

/** Providers to try, in order. */
export function providers(): Provider[] {
  const forced = (process.env.AI_PROVIDER ?? "").trim().toLowerCase() as Provider | "";
  const auto: Provider[] = [];
  if (process.env.GROQ_API_KEY) auto.push("groq");
  if (process.env.GEMINI_API_KEY) auto.push("gemini");
  if (process.env.OPENROUTER_API_KEY) auto.push("openrouter");
  if (config.anthropicApiKey) auto.push("anthropic");
  if (forced) return [forced, ...auto.filter((p) => p !== forced)];
  return auto;
}

export const llmAvailable = () => providers().length > 0;

/** Label stored with cached AI results (e.g. "groq:llama-3.3-70b-versatile"). */
export function llmLabel() {
  const p = providers()[0];
  if (!p) return "rules";
  if (p === "anthropic") return `anthropic:${config.doobieModel}`;
  return `${p}:${process.env.AI_MODEL || PRESETS[p].model}`;
}

async function openAiCompatible(p: Exclude<Provider, "anthropic">, system: string, messages: ChatMessage[], opts: { maxTokens: number; json: boolean }) {
  const preset = PRESETS[p];
  const forcedFirst = providers()[0] === p;
  const baseUrl = (forcedFirst && process.env.AI_BASE_URL) || preset.baseUrl;
  const model = (forcedFirst && process.env.AI_MODEL) || preset.model;
  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${preset.key() ?? ""}` },
    body: JSON.stringify({
      model,
      max_tokens: opts.maxTokens,
      temperature: 0.4,
      messages: [{ role: "system", content: system }, ...messages],
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`${p} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return body.choices?.[0]?.message?.content?.trim() || null;
}

async function anthropic(system: string, messages: ChatMessage[], opts: { maxTokens: number }) {
  const client = aiClient();
  if (!client) return null;
  const response = await client.messages.create({ model: config.doobieModel, max_tokens: opts.maxTokens, system, messages });
  if (response.stop_reason === "refusal") return null;
  return response.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim() || null;
}

/** Returns the model's text, or null when no provider is available / all failed. */
export async function llmChat(input: { system: string; messages: ChatMessage[]; maxTokens?: number; json?: boolean }): Promise<string | null> {
  const opts = { maxTokens: input.maxTokens ?? 1200, json: input.json ?? false };
  // history must start with a user turn
  const messages = [...input.messages];
  while (messages.length && messages[0]!.role !== "user") messages.shift();
  for (const p of providers()) {
    try {
      const text = p === "anthropic" ? await anthropic(input.system, messages, opts) : await openAiCompatible(p, input.system, messages, opts);
      if (text) return text;
    } catch (err) {
      console.error(`LLM provider ${p} failed, trying next:`, (err as Error).message);
    }
  }
  return null;
}

/** Extract the first JSON object from a model reply (tolerates ```json fences). */
export function parseJsonReply(text: string | null): unknown {
  if (!text) return null;
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}
