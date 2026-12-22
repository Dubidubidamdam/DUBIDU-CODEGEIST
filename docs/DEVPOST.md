# Devpost submission — copy/paste text (English)

> Replace `<YOUTUBE_LINK>` with the public YouTube video before submitting.

## Project name
DUBIDU — Doobie for Jira & Confluence

## Tagline
Turn scattered notes about children with special needs into decisions, reports and a year-in-review families love — inside Jira, Confluence and Rovo.

## Category
Apps for Specialized Industries (healthcare / special education)

## Bonus prizes
Best Agents – Rovo/Assignable agents · Best app with Atlassian MCP

## Inspiration
In Indonesia, a child with special educational needs in an inclusive school is supported by a small team: parents, a shadow teacher, a psychologist, a special-needs teacher (GPK) and an inclusion coordinator. In our field interviews with parents, teachers, GPKs and psychologists we heard the same thing: the context about one child is everywhere — teacher notes, psychologist observations, WhatsApp chats, spreadsheets. Coordinators decide without the full picture, semester reports take hours, and parents rarely get a summary that is easy to understand and motivating. Our Dubidu app already collects structured session report cards from shadow teachers. We wanted that context to reach the place where the team actually manages cases.

## What it does
- **Dubidu Child Context (Jira issue panel):** one Jira issue = one child case. The panel shows initials, school level, needs, active teacher and phase, the score trend per aspect (focus, emotional regulation, communication, social interaction, independence) for the last 8 sessions, and the "needs attention" items from the latest report card. Buttons: *Ask Doobie*, *Generate Wrap*, *Draft observation report*. A "Link child" form stores only a pseudonymous reference (e.g. `DBD-12`) as an issue property.
- **Doobie Case Assistant (Rovo agent):** reads Jira, Confluence and Dubidu data through five reusable actions, cites session numbers and dates, recommends next focus points, finds replacement shadow teachers with "why a good fit" reasons, and — after asking for confirmation — creates Confluence pages and Jira comments. It answers in the user's language, never diagnoses and never reveals names.
- **Dubidu Wrap:** a "year in review" story for families and the team: sessions, hours of support, mood check-in days, most-improved skill with a monthly mini chart, best moments, mood of the year, recurring themes, the team behind the scenes with a parent quote, and focus for next year. One click saves it as a Confluence page to export as PDF. With fewer than 4 sessions it shows a compact version instead of empty cards. It opens from the panel (native card-by-card dialog) and, as a full-screen illustrated story with the Doobie mascot, from the issue's ••• menu → **Dubidu Wrap**.
- **Observation reports in Confluence:** a structured draft (identity by initials, period, progress per aspect, findings, recommendations, notes for home, data sources) in the *Child Cases* space, linked from the Jira issue.
- **Dubidu Cases project page:** every child, school level, needs, teacher, latest status and linked issue, with Wrap and Ask-Doobie shortcuts.
- **MCP server:** the same five tools through the Atlassian MCP server for Claude Desktop, Claude Code and Cursor, with an open-source `skill.md`.

## How we built it
- **Forge** (Node 22 runtime): `jira:issuePanel` and `jira:projectPage` in UI Kit (charts, tables, forms), a **Custom UI** (React + Vite) `jira:issueAction` for the full Wrap story plus a native UI Kit Wrap dialog, two `rovo:agent` modules, five `action` modules and one `rovo:mcp` module, Forge KVS, `requestJira` / `requestConfluence`.
- **One core, three surfaces:** UI resolvers, Rovo actions and MCP tools all call the same `core.ts`, so there is no duplicated logic.
- **Deterministic engine:** every number is computed in `shared/engine.ts` — the same file runs in the Forge functions and in our Express 5 + Prisma 7 + PostgreSQL backend (`/api/forge/*`, protected by an `X-Forge-Key` secret stored as an encrypted Forge variable). LLMs only write narrative; the agent may pick the Wrap's best moments, but the engine accepts only achievements that exist in the data.
- **Installs and works immediately:** without configuration the app uses a seeded, fictional English dataset (3 children, 83 sessions across 2026, ~370 mood check-ins, 9 teachers) — the same generator seeds the backend database, so demo and live mode match.
- **Free AI:** all in-product AI runs on Rovo. For the Dubidu mobile app we replaced the paid-only LLM setup with a gateway that prefers free providers (Groq Llama 3.3 70B, Gemini 2.5 Flash, OpenRouter free models, local Ollama) with fail-over and rule-based fallback.

## Challenges
Keeping numbers trustworthy while still letting an agent be helpful; designing for strict privacy (pseudonymous references only, no names, no diagnosis); making the app meaningful for judges who don't have Dubidu data; and fitting Rovo actions, MCP tools and UI onto a single implementation.

## Accomplishments
A complete loop from data to decision to document: panel → agent → Confluence page → Jira comment, served by the same actions in Jira, Rovo Chat and external MCP clients.

## What we learned
Rovo actions are a great unit of reuse: once an action is well described, a second agent and an external MCP client can use it with zero new code.

## What's next
Wrap inside the Dubidu mobile app for parents, Teamwork Graph integration, Marketplace listing, and Bahasa Indonesia templates.

## How it meets the main technology requirement
Built on **Atlassian Forge** (`manifest.yml`, Forge functions, UI Kit, Custom UI, KVS) and integrated with **Jira** (issue panel, project page, issue properties, comments, JQL search), **Confluence** (space + page creation and updates in storage format) and **Rovo** (two agents, five reusable actions, `rovo:mcp`).

## Testing instructions
1. Install with **[installation link](https://developer.atlassian.com/console/install/01617062-f6cb-4d0c-a44e-0e84bd9a57f9?signature=AYABeFJvmnoAMUzBDvy2GbTz2agAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBI0k24574Kp3jqScH%2FGtqjwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKmDKCmrCArlsF71OgIBEIA7F3wzTVwCuLYfVssWzLft9uAAk5ToyURE6QtOREPpAV676oSHWSvPJ4msmHnSHibNNCR%2BISjomPs4AngAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEpvjj%2BR6w3Ul7lKHJxmCcrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM4EBz%2BF5Ne27S1gsGAgEQgDvPoTqdEk1j1jc56ozQ%2BliDk5NvmE%2BIcAQkda3p8uNSCC6eDljSneJuY0KtsvjBfoGtOOzAV%2Fsx7Ih82wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd3%2BDC%2Fmx%2B%2BDffhl6AbYAYQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxVw3HODjwJ12gt6QgCARCAO4lKdd5IfE41MQoI%2BDSlb%2BRfAYhDAomPaX5SnMzYDTvbwcL0OKO8fR8UaJon7fDA6J%2BfwY1m86%2FF5sngAgAAAAAMAAAQAAAAAAAAAAAAAAAAABGw%2FtEZgXwk3dK%2FvvF0sk3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADITZtmxdceHrQT%2BB%2B3%2FwnN5MEtPWHl0POnU72x9%2BTlXJYQTXVynlHnfCrCNt3HsBBebeF5iEOJOVg9KtMfqLioL3tU%3D&product=confluence&product=jira)** on a site with Jira, Confluence and Rovo. Approve the scopes.
2. Create a Jira issue with summary **`DBD-12 · Child Case`** (any project/issue type). Open it: the *Dubidu Child Context* panel links automatically. Other demo children: `DBD-07` (38 sessions), `DBD-21` (3 sessions → compact Wrap).
3. In the panel click **Generate Wrap**, step through the cards with **Next →** and click **Share to Confluence** (a Jira comment links the page). For the full illustrated story open the issue's **••• → Dubidu Wrap** (the app creates the *Child Cases* space, key `CHILD`; if space creation is not permitted on your site, create a space with key `CHILD` first).
4. Click **Ask Doobie** → try "Summarize this child's progress over the last month", "Find a replacement shadow teacher for this child", "Draft an observation report in Confluence" (the agent asks for confirmation before creating pages).
5. Open **Rovo Chat → Doobie Family Letters** to see a second agent reusing the same actions.
6. Project sidebar → **Dubidu Cases**.
7. MCP: an admin enables external MCP clients for the app (Atlassian Administration → Apps → Sites → Connected apps). Connect `https://mcp.atlassian.com/forge/01617062-f6cb-4d0c-a44e-0e84bd9a57f9` in Claude Desktop/Claude Code/Cursor and follow `skill.md`.
No external accounts or keys are required — the app ships with fictional demo data.

---

## Bonus write-up — Best Agents (Rovo)
**Doobie Case Assistant** (`rovo:agent`) is a case-management assistant for special-needs support teams. It uses five **reusable** `action` modules:

| Action | Verb | Purpose |
|---|---|---|
| `get-child-progress` | GET | scores per aspect, trend, attention items, source sessions |
| `get-session-notes` | GET | latest daily notes, achievements, home tips |
| `find-matching-teachers` | GET | Dubidu smart matching, top verified teachers + reasons |
| `generate-child-wrap` | CREATE | year-in-review data + Confluence page + Jira comment |
| `create-observation-report` | CREATE | Confluence report + Jira comment |

- **Reusable:** a second agent, **Doobie Family Letters**, uses the same actions for parent communication with no new code, and the same actions are the MCP tools.
- **Context-aware:** inside Jira, actions get the issue key automatically and resolve the child through the issue property (or the summary).
- **Grounded & safe:** actions return source sessions and dates; the prompt forbids diagnoses and names, requires confirmation before CREATE actions and forbids invented numbers. Action errors are returned as structured messages so the agent can recover (e.g. list available children).

```yaml
rovo:agent:
  - key: doobie-case-assistant
    name: Doobie Case Assistant
    prompt: resource:agent-prompts;doobie-agent.md
    actions: [get-child-progress, get-session-notes, find-matching-teachers, generate-child-wrap, create-observation-report]
  - key: doobie-family-letters
    name: Doobie Family Letters
    actions: [get-child-progress, get-session-notes, generate-child-wrap]
action:
  - key: generate-child-wrap
    function: fn-wrap
    actionVerb: CREATE
    inputs: { childRef: …, issueKey: …, year: …, highlights: …, agentNote: … }
```

## Bonus write-up — Best app with Atlassian MCP
The app's `rovo:mcp` module exposes the same five actions as MCP tools through the Atlassian MCP server (`https://mcp.atlassian.com/forge/01617062-f6cb-4d0c-a44e-0e84bd9a57f9`, OAuth 2.1, user permissions). There is **no separate MCP logic**: the tool handlers are the action handlers, which call the same core as the Jira UI. We publish an open-source **`skill.md`** that third-party agents (Claude Desktop, Claude Code, Cursor) can add: how to connect, the tool table, when to call each tool, example prompts, and mandatory privacy rules (no names, no diagnoses, confirmation before write tools, no invented numbers). Example: a psychologist in Claude Desktop asks "Summarize DBD-12's progress and draft the Wrap" → `get-child-progress` → `generate-child-wrap` → the Confluence page appears.

```yaml
rovo:mcp:
  - key: dubidu-mcp
    name: DUBIDU
    tools: [get-child-progress, get-session-notes, find-matching-teachers, generate-child-wrap, create-observation-report]
```

## AI use & third-party declaration
Development assisted by Claude Code (Anthropic). Runtime AI: Atlassian Rovo. Optional in the mobile backend: Groq, Google Gemini, OpenRouter or Anthropic APIs under their terms. Mascot artwork is the team's own Dubidu asset; no stock photos or copyrighted music. All demo children, teachers and quotes are fictional. The Forge app was built during the submission period on top of the team's existing Dubidu backend.

---

## Video script (under 5 minutes, English)
1. **0:00–0:40 Problem** — scattered context, manual reports; who the users are; field-research clips.
2. **0:40–1:00 Context** — the Dubidu app families and shadow teachers use (brief shot; the Forge app runs on fictional demo data, live sync is the next step).
3. **1:00–1:50 Jira** — coordinator opens `DBD-12 · Child Case` → Dubidu Child Context panel: trend, needs attention.
4. **1:50–2:50 Rovo** — "Summarize progress" → "Find a replacement teacher": agent cites sessions and explains matches.
5. **2:50–3:50 Wrap** — "Create this year's Wrap" → story cards (••• → Dubidu Wrap) → Share to Confluence → page + Jira comment.
6. **3:50–4:30 MCP** — Claude Desktop calls the same tools; page appears in Confluence.
7. **4:30–4:55** — architecture (one core, deterministic numbers), privacy, impact for Indonesian inclusive schools, close.
