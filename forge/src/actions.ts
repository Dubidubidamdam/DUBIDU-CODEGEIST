// Rovo action handlers (also exposed as MCP tools through the rovo:mcp module).
// Signature per Forge docs: (payload, context). Inputs are properties of the payload;
// when called from Rovo Chat inside Jira, payload.context.jira.issueKey is filled in.

import {
  createObservationReport,
  findTeachers,
  generateChildWrap,
  getChildProgress,
  getSessionNotes,
  type RefInput,
  UserFacingError,
} from "./core";

interface ActionPayload {
  childRef?: string;
  issueKey?: string;
  periodDays?: number | string;
  limit?: number | string;
  city?: string;
  year?: number | string;
  highlights?: string;
  agentNote?: string;
  psychologistNotes?: string;
  context?: { jira?: { issueKey?: string }; confluence?: { contentId?: string } };
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

function refInput(p: ActionPayload): RefInput {
  return { childRef: p.childRef || null, issueKey: p.issueKey || p.context?.jira?.issueKey || null };
}

/** Never throw at Rovo: return a structured error the agent can explain to the user. */
async function safe<T>(name: string, fn: () => Promise<T>) {
  try {
    return await fn();
  } catch (e) {
    console.error(`[${name}]`, e);
    const message = e instanceof UserFacingError ? e.message : `Dubidu could not complete ${name}: ${(e as Error).message}`;
    return { ok: false, error: message };
  }
}

export const getChildProgressAction = (p: ActionPayload) =>
  safe("get-child-progress", () => getChildProgress({ ...refInput(p), periodDays: num(p.periodDays) }));

export const getSessionNotesAction = (p: ActionPayload) =>
  safe("get-session-notes", () => getSessionNotes({ ...refInput(p), limit: num(p.limit) }));

export const findMatchingTeachersAction = (p: ActionPayload) =>
  safe("find-matching-teachers", () => findTeachers({ ...refInput(p), city: p.city || null, limit: num(p.limit) }));

export const generateChildWrapAction = (p: ActionPayload) =>
  safe("generate-child-wrap", () =>
    generateChildWrap({ ...refInput(p), year: num(p.year), highlights: p.highlights || null, agentNote: p.agentNote || null }),
  );

export const createObservationReportAction = (p: ActionPayload) =>
  safe("create-observation-report", () =>
    createObservationReport({ ...refInput(p), psychologistNotes: p.psychologistNotes || null, periodDays: num(p.periodDays) }),
  );
