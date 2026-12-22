// Resolver for the UI surfaces (Jira issue panel, project page, Wrap story modal).

import Resolver from "@forge/resolver";

import {
  childrenOverview,
  createObservationReport,
  generateChildWrap,
  getChildProgress,
  previewWrap,
  UserFacingError,
} from "./core";
import { ChildNotFoundError, getSnapshot } from "./data/source";
import { normalizeRef, resolveChildRef, searchProjectIssues, setLinkedRef } from "./services/atlassian";
import { sessionNotes } from "./engine/engine";

const resolver = new Resolver();

type Ctx = { extension?: { issue?: { key?: string }; project?: { key?: string }; modal?: { childRef?: string; issueKey?: string } } };

/**
 * Issue key from the product context (set by Jira, not by the browser). The Wrap modal passes it via its
 * modal context; every write still re-checks the user's permission on that issue (services/atlassian.ts).
 */
const issueKeyOf = (context: Ctx, _payload?: unknown) => context.extension?.issue?.key || context.extension?.modal?.issueKey || null;

async function wrapErrors<T>(fn: () => Promise<T>) {
  try {
    return { ok: true as const, data: await fn() };
  } catch (e) {
    console.error(e);
    return { ok: false as const, error: e instanceof UserFacingError ? e.message : (e as Error).message };
  }
}

/** Everything the issue panel needs in one call. */
resolver.define("getPanel", ({ payload, context }) =>
  wrapErrors(async () => {
    const issueKey = issueKeyOf(context as Ctx, payload as { issueKey?: string });
    const overview = await childrenOverview();
    const resolved = await resolveChildRef({ issueKey });
    if (!resolved.ref) return { linked: false as const, issueKey, children: overview.children, dataMode: overview.dataMode };
    let snapshot;
    try {
      snapshot = await getSnapshot(resolved.ref);
    } catch (e) {
      if (!(e instanceof ChildNotFoundError)) throw e;
      // e.g. summary says "DBD-99" or the child was removed: let the user re-link
      return { linked: false as const, issueKey, children: overview.children, dataMode: overview.dataMode, warning: `${resolved.ref} (from the ${resolved.via}) is not a known Dubidu child.` };
    }
    const progress = await getChildProgress({ childRef: resolved.ref, periodDays: 60 });
    const notes = sessionNotes(snapshot, 3);
    return { linked: true as const, issueKey, linkedVia: resolved.via, progress, notes, children: overview.children, dataMode: overview.dataMode };
  }),
);

resolver.define("linkChild", ({ payload, context }) =>
  wrapErrors(async () => {
    const p = payload as { issueKey?: string; childRef?: string | null };
    const issueKey = issueKeyOf(context as Ctx, p);
    if (!issueKey) throw new UserFacingError("Open this panel from a Jira issue to link a child.");
    if (p.childRef) await getSnapshot(p.childRef); // validate
    const ref = p.childRef ? normalizeRef(p.childRef) : null;
    await setLinkedRef(issueKey, ref);
    return { issueKey, childRef: ref };
  }),
);

resolver.define("listCases", ({ payload, context }) =>
  wrapErrors(async () => {
    const projectKey = (payload as { projectKey?: string })?.projectKey || (context as Ctx).extension?.project?.key;
    const overview = await childrenOverview();
    let issues: { key: string; summary: string; status: string | null; assignee: string | null; childRef: string | null }[] = [];
    if (projectKey) {
      const raw = await searchProjectIssues(projectKey).catch(() => []);
      issues = raw.map((i) => {
        const prop = i.properties?.dubiduChildRef as { ref?: string } | string | undefined;
        const fromProp = typeof prop === "string" ? prop : prop?.ref;
        const fromSummary = i.fields.summary.match(/\bDBD-\d+\b/i)?.[0];
        return {
          key: i.key,
          summary: i.fields.summary,
          status: i.fields.status?.name ?? null,
          assignee: i.fields.assignee?.displayName ?? null,
          childRef: fromProp || fromSummary ? normalizeRef((fromProp || fromSummary)!) : null,
        };
      });
    }
    return { projectKey: projectKey ?? null, issues, children: overview.children, dataMode: overview.dataMode };
  }),
);

resolver.define("getWrap", ({ payload, context }) =>
  wrapErrors(async () => {
    const p = payload as { childRef?: string; issueKey?: string; year?: number };
    const modal = (context as Ctx).extension?.modal ?? {};
    return previewWrap({ childRef: p.childRef || modal.childRef || null, issueKey: issueKeyOf(context as Ctx, p), year: p.year ?? null });
  }),
);

resolver.define("shareWrap", ({ payload, context }) =>
  wrapErrors(async () => {
    const p = payload as { childRef?: string; issueKey?: string; year?: number };
    const modal = (context as Ctx).extension?.modal ?? {};
    return generateChildWrap({ childRef: p.childRef || modal.childRef || null, issueKey: issueKeyOf(context as Ctx, p), year: p.year ?? null });
  }),
);

resolver.define("draftObservation", ({ payload, context }) =>
  wrapErrors(async () => {
    const p = payload as { childRef?: string; issueKey?: string; psychologistNotes?: string };
    return createObservationReport({ childRef: p.childRef || null, issueKey: issueKeyOf(context as Ctx, p), psychologistNotes: p.psychologistNotes || null });
  }),
);

export const handler = resolver.getDefinitions();
