// Core operations. ONE implementation used by:
//   • Rovo actions (src/actions.ts) — for the Doobie agents
//   • rovo:mcp tools (the same action modules, exposed through the Atlassian MCP server)
//   • UI resolvers (src/resolvers.ts) — for the Jira issue panel, project page and Wrap view
// There is no duplicated logic between the three surfaces.

import { kvs } from "@forge/kvs";

import { observationPage, wrapPage, wrapPageTitle } from "./confluence/templates";
import { ChildNotFoundError, dataMode, getSnapshot, getTeacherCandidates, listChildren } from "./data/source";
import { buildObservationReport, buildWrap, computeProgress, findMatchingTeachers, sessionNotes } from "./engine/engine";
import { addIssueComment, resolveChildRef, siteBaseUrl, upsertPage } from "./services/atlassian";

export class UserFacingError extends Error {}

export interface RefInput {
  childRef?: string | null;
  issueKey?: string | null;
}

async function demoRefsHint() {
  const refs = (await listChildren()).map((c) => `${c.ref} (${c.initials}, ${c.schoolLevel})`);
  return refs.join(", ");
}

/** Resolve and load a child, or throw a helpful error that tells the agent what to ask for. */
export async function loadChild(input: RefInput) {
  const resolved = await resolveChildRef(input);
  if (!resolved.ref) {
    throw new UserFacingError(
      `No Dubidu child is linked${resolved.issueKey ? ` to ${resolved.issueKey}` : ""}. ` +
        `Pass a childRef, or link the issue from the "Dubidu Child Context" panel. Available children: ${await demoRefsHint()}.`,
    );
  }
  try {
    const child = await getSnapshot(resolved.ref);
    return { child, issueKey: resolved.issueKey, linkedVia: resolved.via };
  } catch (e) {
    if (e instanceof ChildNotFoundError) throw new UserFacingError(`${e.message} Available children: ${await demoRefsHint()}.`);
    throw e;
  }
}

const meta = (linkedVia: string) => ({ dataMode: dataMode(), linkedVia, generatedAt: new Date().toISOString() });

export async function getChildProgress(input: RefInput & { periodDays?: number | null }) {
  const { child, linkedVia } = await loadChild(input);
  const progress = computeProgress(child, input.periodDays ?? 30);
  return { ok: true, ...progress, meta: meta(linkedVia) };
}

export async function getSessionNotes(input: RefInput & { limit?: number | null }) {
  const { child, linkedVia } = await loadChild(input);
  return { ok: true, ...sessionNotes(child, input.limit ?? 5), meta: meta(linkedVia) };
}

export async function findTeachers(input: RefInput & { city?: string | null; limit?: number | null }) {
  const { child, linkedVia } = await loadChild(input);
  const result = findMatchingTeachers(child, await getTeacherCandidates(), { city: input.city, limit: input.limit ?? 3 });
  return { ok: true, ...result, currentTeacher: child.activeTeacher, meta: meta(linkedVia) };
}

const splitList = (s?: string | null) =>
  (s ?? "")
    .split(/[|;\n]|,(?=\s*(?:session\s*)?\d)/i)
    .map((x) => x.trim())
    .filter(Boolean);

/** Wrap data only (no side effects) — used by the Wrap story view. */
export async function previewWrap(input: RefInput & { year?: number | null; highlights?: string | null }) {
  const { child, linkedVia } = await loadChild(input);
  const wrap = buildWrap(child, input.year ?? undefined, { highlights: splitList(input.highlights) });
  const saved = (await kvs.get(`wrap-page:${child.ref}:${wrap.year}`)) as { id: string; url: string; title: string } | undefined;
  return { wrap, nickname: child.nickname, savedPage: saved ?? null, meta: meta(linkedVia) };
}

/** Wrap + Confluence page "Dubidu Wrap <year> — <ref>" (+ Jira comment when an issue is known). */
export async function generateChildWrap(input: RefInput & { year?: number | null; highlights?: string | null; agentNote?: string | null }) {
  const { child, issueKey, linkedVia } = await loadChild(input);
  const wrap = buildWrap(child, input.year ?? undefined, { highlights: splitList(input.highlights) });
  const page = await upsertPage(wrapPageTitle(wrap), wrapPage(wrap, child, input.agentNote));
  await kvs.set(`wrap-page:${child.ref}:${wrap.year}`, { id: page.id, url: page.url, title: page.title });
  let comment: string | null = null;
  // comment only when the page is new, so re-sharing an updated Wrap doesn't spam the issue
  if (issueKey && page.created) {
    await addIssueComment(issueKey, `🐻‍❄️ Dubidu Wrap ${wrap.year} is ready:`, { title: page.title, url: page.url })
      .then(() => (comment = issueKey))
      .catch(() => undefined);
  }
  return {
    ok: true,
    childRef: child.ref,
    year: wrap.year,
    compact: wrap.compact,
    confluencePage: page,
    jiraComment: comment,
    stats: wrap.stats,
    mostImproved: wrap.mostImproved && { aspect: wrap.mostImproved.aspect, from: wrap.mostImproved.from, to: wrap.mostImproved.to, delta: wrap.mostImproved.delta },
    bestMoments: wrap.bestMoments,
    achievementPool: wrap.achievementPool.slice(-15),
    mood: wrap.mood,
    themes: wrap.themes,
    nextFocus: wrap.nextFocus,
    parentQuote: wrap.parentQuote,
    cards: wrap.cards.map((c) => ({ id: c.id, title: c.title, narrative: c.narrative })),
    meta: meta(linkedVia),
  };
}

export async function createObservationReport(input: RefInput & { psychologistNotes?: string | null; periodDays?: number | null }) {
  const { child, issueKey, linkedVia } = await loadChild(input);
  const report = buildObservationReport(child, { periodDays: input.periodDays ?? 30, psychologistNotes: input.psychologistNotes });
  const issue = issueKey ? { key: issueKey, url: `${await siteBaseUrl()}/browse/${issueKey}` } : null;
  const page = await upsertPage(report.title, observationPage(report, issue));
  let comment: string | null = null;
  if (issueKey && page.created) {
    await addIssueComment(issueKey, "📝 Observation report drafted in Confluence:", { title: page.title, url: page.url })
      .then(() => (comment = issueKey))
      .catch(() => undefined);
  }
  return {
    ok: true,
    childRef: child.ref,
    confluencePage: page,
    jiraComment: comment,
    period: report.period,
    findings: report.findings,
    recommendations: report.recommendations,
    homeNotes: report.homeNotes,
    sources: report.sources,
    meta: meta(linkedVia),
  };
}

export async function childrenOverview() {
  return { children: await listChildren(), dataMode: dataMode() };
}
