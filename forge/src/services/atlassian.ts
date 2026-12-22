// Thin wrappers around Jira and Confluence REST APIs.
// Writes are made as the app (asApp) so they also work from Rovo/MCP calls; if the app user
// lacks a permission we retry as the invoking user (asUser).

import api, { route } from "@forge/api";
import { kvs } from "@forge/kvs";

export const ISSUE_PROPERTY = "dubiduChildRef";
const REF_PATTERN = /\bDBD-\d+\b/i;

/** "dbd-12" → "DBD-12"; any other id (e.g. a backend cuid) is kept as-is (case-sensitive). */
export function normalizeRef(ref: string) {
  const r = ref.trim();
  const m = r.match(REF_PATTERN);
  return m ? m[0].toUpperCase() : r;
}

/**
 * Writes are made as the app (so they also work from Rovo/MCP), therefore we first check that the
 * CURRENT USER may do this on the issue. Never trust an issue key coming from a browser or an LLM.
 */
export async function userCan(issueKey: string, permission: "EDIT_ISSUES" | "ADD_COMMENTS") {
  try {
    const res = await api.asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=${permission}`);
    if (!res.ok) return false;
    const body = (await res.json()) as { permissions?: Record<string, { havePermission?: boolean }> };
    return body.permissions?.[permission]?.havePermission === true;
  } catch {
    return false;
  }
}

type Requester = "app" | "user";
const jira = (who: Requester) => (who === "app" ? api.asApp() : api.asUser()).requestJira;
const confluence = (who: Requester) => (who === "app" ? api.asApp() : api.asUser()).requestConfluence;

async function json<T>(res: { ok: boolean; status: number; json: () => Promise<unknown>; text: () => Promise<string> }, what: string): Promise<T> {
  if (!res.ok) throw new Error(`${what} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as T;
}

async function withFallback<T>(fn: (who: Requester) => Promise<T>): Promise<T> {
  try {
    return await fn("app");
  } catch (appError) {
    try {
      return await fn("user");
    } catch {
      throw appError;
    }
  }
}

// ---------------------------------------------------------------------------
// Jira
// ---------------------------------------------------------------------------

export async function siteBaseUrl(): Promise<string> {
  const cached = (await kvs.get("site:baseUrl")) as string | undefined;
  if (cached) return cached;
  const info = await json<{ baseUrl: string }>(await api.asApp().requestJira(route`/rest/api/3/serverInfo`), "Read site info");
  await kvs.set("site:baseUrl", info.baseUrl);
  return info.baseUrl;
}

export async function getIssue(issueKey: string) {
  return withFallback(async (who) =>
    json<{ key: string; fields: { summary: string; status?: { name: string }; assignee?: { displayName: string } | null; project: { key: string } } }>(
      await jira(who)(route`/rest/api/3/issue/${issueKey}?fields=summary,status,assignee,project`),
      `Read issue ${issueKey}`,
    ),
  );
}

export async function getLinkedRef(issueKey: string): Promise<string | null> {
  try {
    const res = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${ISSUE_PROPERTY}`);
    if (res.ok) {
      const body = (await res.json()) as { value?: unknown };
      if (typeof body.value === "string" && body.value) return normalizeRef(body.value);
      if (body.value && typeof (body.value as { ref?: string }).ref === "string") return normalizeRef((body.value as { ref: string }).ref);
    }
  } catch {
    // fall through to KVS
  }
  const stored = (await kvs.get(`issue-ref:${issueKey}`)) as string | undefined;
  return stored ?? null;
}

export async function setLinkedRef(issueKey: string, ref: string | null) {
  if (!(await userCan(issueKey, "EDIT_ISSUES"))) throw new Error(`You don't have permission to edit ${issueKey}.`);
  if (ref) {
    await kvs.set(`issue-ref:${issueKey}`, ref);
    await withFallback(async (who) => {
      const res = await jira(who)(route`/rest/api/3/issue/${issueKey}/properties/${ISSUE_PROPERTY}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ref, linkedAt: new Date().toISOString() }),
      });
      if (!res.ok && res.status !== 201) throw new Error(`Set issue property failed (${res.status})`);
    }).catch(() => undefined); // KVS already holds the mapping
  } else {
    await kvs.delete(`issue-ref:${issueKey}`);
    await api
      .asApp()
      .requestJira(route`/rest/api/3/issue/${issueKey}/properties/${ISSUE_PROPERTY}`, { method: "DELETE" })
      .catch(() => undefined);
  }
}

/** Child ref from: explicit input → issue property/KVS → "DBD-12" in the issue summary. */
export async function resolveChildRef(input: { childRef?: string | null; issueKey?: string | null }): Promise<{ ref: string | null; issueKey: string | null; via: string }> {
  const explicit = input.childRef?.trim();
  if (explicit) {
    return { ref: normalizeRef(explicit), issueKey: input.issueKey ?? null, via: "input" };
  }
  const issueKey = input.issueKey?.trim() || null;
  if (!issueKey) return { ref: null, issueKey: null, via: "none" };
  const linked = await getLinkedRef(issueKey);
  if (linked) return { ref: linked, issueKey, via: "issue property" };
  try {
    const issue = await getIssue(issueKey);
    const m = issue.fields.summary.match(REF_PATTERN);
    if (m) return { ref: m[0].toUpperCase(), issueKey, via: "issue summary" };
  } catch {
    // ignore
  }
  return { ref: null, issueKey, via: "none" };
}

export async function addIssueComment(issueKey: string, text: string, link: { title: string; url: string }) {
  if (!(await userCan(issueKey, "ADD_COMMENTS"))) throw new Error(`No permission to comment on ${issueKey}`);
  const body = {
    body: {
      type: "doc",
      version: 1,
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: `${text} ` },
            { type: "text", text: link.title, marks: [{ type: "link", attrs: { href: link.url } }] },
          ],
        },
      ],
    },
  };
  return withFallback(async (who) =>
    json<{ id: string }>(
      await jira(who)(route`/rest/api/3/issue/${issueKey}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      }),
      `Comment on ${issueKey}`,
    ),
  );
}

export async function searchProjectIssues(projectKey: string) {
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      jql: `project = "${projectKey.replace(/"/g, "")}" ORDER BY created DESC`,
      fields: ["summary", "status", "assignee", "issuetype"],
      properties: [ISSUE_PROPERTY],
      maxResults: 50,
    }),
  });
  const body = await json<{
    issues: { key: string; fields: { summary: string; status?: { name: string }; assignee?: { displayName: string } | null; issuetype?: { name: string } }; properties?: Record<string, unknown> }[];
  }>(res, "Search issues");
  return body.issues;
}

// ---------------------------------------------------------------------------
// Confluence
// ---------------------------------------------------------------------------

export const SPACE_KEY = () => (process.env.CONFLUENCE_SPACE_KEY || "CHILD").toUpperCase();
export const SPACE_NAME = "Child Cases";

interface Space {
  id: string;
  key: string;
  name: string;
}

async function findSpace(who: Requester, key: string): Promise<Space | null> {
  const res = await confluence(who)(route`/wiki/api/v2/spaces?keys=${key}&limit=1`);
  const body = await json<{ results: Space[] }>(res, "Find space");
  return body.results[0] ?? null;
}

/** Space "Child Cases" (key CHILD). Created on first use; falls back to any writable global space. */
export async function ensureSpace(): Promise<Space> {
  const cached = (await kvs.get("confluence:space")) as Space | undefined;
  if (cached) return cached;
  const key = SPACE_KEY();
  let space = (await findSpace("app", key).catch(() => null)) ?? (await findSpace("user", key).catch(() => null));
  if (!space) {
    const payload = {
      key,
      name: SPACE_NAME,
      description: { plain: { value: "Dubidu case documentation: observation reports and Wraps (created by Dubidu Case Context).", representation: "plain" } },
    };
    for (const who of ["app", "user"] as Requester[]) {
      const res = await confluence(who)(route`/wiki/rest/api/space`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        space = await findSpace(who, key).catch(() => null);
        if (space) break;
      }
    }
  }
  if (!space) {
    const res = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?type=global&status=current&limit=1`);
    const body = await json<{ results: Space[] }>(res, "List spaces");
    space = body.results[0] ?? null;
  }
  if (!space) throw new Error(`Could not find or create the Confluence space "${SPACE_NAME}". Create a space with key ${key} and try again.`);
  await kvs.set("confluence:space", space);
  return space;
}

interface PageRef {
  id: string;
  title: string;
  url: string;
  created: boolean;
}

/** Create or update (same title) a page in the Child Cases space. */
export async function upsertPage(title: string, storageBody: string): Promise<PageRef> {
  try {
    return await upsertPageIn(await ensureSpace(), title, storageBody);
  } catch (e) {
    // the cached space may have been deleted or archived: forget it and try once more
    await kvs.delete("confluence:space");
    return upsertPageIn(await ensureSpace(), title, storageBody);
  }
}

async function upsertPageIn(space: Space, title: string, storageBody: string): Promise<PageRef> {
  const base = (await siteBaseUrl()) + "/wiki";
  return withFallback(async (who) => {
    const found = await json<{ results: { id: string; version?: { number: number } }[] }>(
      await confluence(who)(route`/wiki/api/v2/pages?space-id=${space.id}&title=${title}&limit=1`),
      "Find page",
    );
    const existing = found.results[0];
    let page: { id: string; title: string; _links?: { webui?: string } };
    if (existing) {
      const version = existing.version?.number ?? (await json<{ version: { number: number } }>(await confluence(who)(route`/wiki/api/v2/pages/${existing.id}`), "Read page")).version.number;
      page = await json(
        await confluence(who)(route`/wiki/api/v2/pages/${existing.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            id: existing.id,
            status: "current",
            title,
            body: { representation: "storage", value: storageBody },
            version: { number: version + 1, message: "Updated by Dubidu Case Context" },
          }),
        }),
        "Update page",
      );
    } else {
      page = await json(
        await confluence(who)(route`/wiki/api/v2/pages`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ spaceId: space.id, status: "current", title, body: { representation: "storage", value: storageBody } }),
        }),
        "Create page",
      );
    }
    return { id: page.id, title: page.title, url: page._links?.webui ? base + page._links.webui : `${base}/pages/viewpage.action?pageId=${page.id}`, created: !existing };
  });
}
