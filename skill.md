---
name: dubidu-case-context
description: Use the Dubidu Case Context MCP tools (Atlassian MCP server, Forge rovo:mcp) to summarise a special-needs child's progress, read session notes, find matching shadow teachers, and create a year-in-review Wrap or an observation report in Confluence. Trigger when the user mentions a Dubidu case reference such as DBD-12, a Child Case issue in Jira, a Wrap, or an observation report.
license: MIT
---

# Dubidu Case Context — skill for third-party agents

Open-source skill for **Claude Desktop, Claude Code, Cursor** or any MCP client. It teaches the agent how to use the five tools that the **Dubidu Case Context** Forge app exposes through the **Atlassian MCP server** (`rovo:mcp` module). The tools run inside Atlassian Forge with the same resolvers as the in-product Rovo agent — there is no separate logic.

## 1. Connect

Prerequisites: the Dubidu Case Context app is installed on your Atlassian site, and a site/org admin has allowed external MCP access for it (**Atlassian Administration → Apps → Sites → your site → Connected apps → Dubidu Case Context → allow MCP clients**). External exposure is off by default.

MCP endpoint (OAuth 2.1 — you pick the site and approve the scopes in the browser):

```
https://mcp.atlassian.com/forge/<APP_ID>
```

`<APP_ID>` is the UUID at the end of `app.id` in `forge/manifest.yml` (`ari:cloud:ecosystem::app/<APP_ID>`). The team publishes the value for the hosted app in the README.

**Claude Desktop** — Settings → Connectors → *Add custom connector* → name `Dubidu`, URL above → *Connect* and sign in to Atlassian.

**Claude Code**

```bash
claude mcp add --transport http dubidu https://mcp.atlassian.com/forge/<APP_ID>
```

Then run `/mcp` inside Claude Code to authenticate.

**Cursor** — `~/.cursor/mcp.json`

```json
{ "mcpServers": { "dubidu": { "url": "https://mcp.atlassian.com/forge/<APP_ID>" } } }
```

## 2. Tools

| Tool | Kind | Inputs | Returns |
|---|---|---|---|
| `get-child-progress` | read | `childRef` (e.g. `DBD-12`) or `issueKey`, `periodDays` (default 30) | score per aspect (1–5), trend, session count, strongest/weakest aspect, attention items, source sessions |
| `get-session-notes` | read | `childRef`/`issueKey`, `limit` (default 5) | latest daily notes, achievements, home tips |
| `find-matching-teachers` | read | `childRef`/`issueKey`, `city`, `limit` (default 3) | verified teachers, match score, "why a good fit", caution |
| `generate-child-wrap` | **write** | `childRef`/`issueKey`, `year`, `highlights` (session numbers `12\|27\|40`), `agentNote` | Confluence page link, yearly numbers, best moments, mood, next-year focus |
| `create-observation-report` | **write** | `childRef`/`issueKey`, `psychologistNotes`, `periodDays` | Confluence page link, findings, recommendations, home notes, sources |

The demo site uses fictional children **DBD-12** (ADHD & sensory regulation, 42 sessions), **DBD-07** (speech delay, 38 sessions) and **DBD-21** (autism support, 3 sessions — shows the compact Wrap).

## 3. How to use them well

1. Start with `get-child-progress`; if it returns `ok: false`, the error lists the available case references — ask the user which child they mean.
2. For "what should we focus on", combine `get-child-progress` (lowest aspects, below-target items, attention list) with `get-session-notes` (home tips).
3. **Write tools create Confluence pages and Jira comments. Always tell the user what will be created and get an explicit "yes" first.**
4. For a Wrap, you may pick the three best moments yourself: read `achievementPool` from a previous Wrap result (or the session notes) and pass their session numbers in `highlights`. Unknown highlights are ignored — the tool only accepts moments that exist in the data.
5. After a write, return the `confluencePage.url` to the user.

## 4. Example prompts

- "Summarize DBD-12's progress over the last month and cite the sessions you used."
- "What should Elisya's team focus on in the next sessions? Give 3 practical points."
- "Find a replacement shadow teacher for DBD-07 in Surabaya and explain why each one fits."
- "Summarize DBD-12's progress and draft the 2026 Wrap for the parents." *(agent confirms, then calls `generate-child-wrap`)*
- "Draft an observation report for CASE-1 in Confluence and add my notes: calmer in small groups."

## 5. Privacy & safety rules (mandatory)

- Data is pseudonymous: case reference (`DBD-12`), initials and a nickname. **Never ask for or output full names, addresses, phone numbers, school IDs or medical records.**
- **No medical or psychological diagnosis.** Describe observations; recommend the assigned psychologist for clinical questions.
- **Never invent numbers.** Every figure must come from a tool result; cite session numbers and dates.
- Tool calls run with the signed-in user's Atlassian permissions on that site.
- All demo data is fictional.
