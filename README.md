# DUBIDU — Codegeist 2026

> **Category:** Apps for Specialized Industries (healthcare / special education) · **Bonus:** Best Agents (Rovo) · Best app with Atlassian MCP

**DUBIDU** brings the context of a child with special educational needs into the place where inclusive-school and child-development-clinic teams manage cases: **Jira**, **Confluence** and **Rovo**.

Support for one child involves parents, a shadow teacher, a psychologist, a special-needs teacher (GPK) and an inclusion coordinator. Their context is scattered across daily teacher notes, psychologist observations, parent chats and spreadsheets. Coordinators can't see the full picture before deciding (change teacher? new target? refer to therapy?), semester reports take hours to assemble, and parents rarely get a summary that is easy to understand and motivating.

[Dubidu](https://github.com/Dubidubidamdam/Dubidu-new-version) already collects that data from shadow teachers through its mobile app (session report cards with scores per aspect, daily notes, home tips, mood check-ins, parent reviews, smart teacher matching). This Forge app turns it into decisions.

## What it does

| | Feature | Forge module |
|---|---|---|
| F1 | **Dubidu Child Context** panel on every *Child Case* issue — initials, school level, needs, active teacher, phase; score trend per aspect for the last 8 sessions; "needs attention" items from the latest report card; buttons *Ask Doobie*, *Generate Wrap*, *Draft observation report*; "Link child" form | `jira:issuePanel` (UI Kit) |
| F2 | **Doobie Case Assistant** — Rovo agent that reads Jira + Confluence + Dubidu data, cites session numbers and dates, never diagnoses, never shows names, and asks before creating anything | `rovo:agent` + 5 reusable `action`s |
| F3 | **Dubidu Wrap** — a "year in review" story for the family and team (sessions, hours, most-improved skill, best moments, mood of the year, recurring themes, team & parent quote, focus for next year), saved permanently to Confluence | UI Kit dialog + Custom UI `jira:issueAction` + Confluence page |
| F4 | **Observation report** drafted in the *Child Cases* Confluence space and linked back to the Jira issue | `action` + Confluence REST |
| F5 | **MCP server** exposing the same five tools to Claude Desktop / Claude Code / Cursor, plus an open-source [`skill.md`](skill.md) | `rovo:mcp` |
| + | **Dubidu Cases** project page listing every child and its linked case | `jira:projectPage` (UI Kit) |
| + | **Doobie Family Letters** — a second Rovo agent that reuses the same actions for parent communication | `rovo:agent` |

**Numbers are never produced by an LLM.** Every figure (scores, trends, hours, mood distribution, matching scores) is computed by a deterministic engine ([`shared/engine.ts`](shared/engine.ts)) that is shared, file-for-file, between the Forge functions and the Dubidu backend. Rovo only writes narrative on top of those results — and can choose the Wrap's "best moments", but only from achievements that really exist.

## Architecture

```
Jira issue panel / project page ─┐
Wrap story (Custom UI action) ───┤   resolvers.ts ─┐
Rovo Chat → Doobie agents ───────┤   actions.ts  ──┼─► core.ts ─► engine (deterministic) ─► data/source.ts
Claude / Cursor → Atlassian MCP ─┘   (rovo:mcp = same actions)          │                       │
                                                                         ▼                       ├─ demo mode: built-in fictional dataset
                                                     Confluence pages + Jira comments            └─ live mode: Dubidu API /api/forge/* (X-Forge-Key)
                                                     (requestConfluence / requestJira)                        Express 5 + Prisma 7 + PostgreSQL
```

* **One implementation for three surfaces** — UI resolvers, Rovo actions and MCP tools all call `forge/src/core.ts`.
* **Works right after install** — with no configuration the app uses a built-in, fictional English dataset (3 children, 83 sessions across 2026, ~370 mood check-ins, 9 teachers). Connect a real Dubidu backend with two encrypted Forge variables.
* **Privacy by design** — only a pseudonymous case reference (`DBD-12`), initials and a nickname leave Dubidu. No full names, contacts, addresses or medical files. The link between a Jira issue and a child is an issue property holding only the reference.
* **Storage** — Forge KVS for issue ↔ child mapping fallback, Confluence space and saved Wrap links.

## Repository layout

```
forge/                     Forge app (manifest.yml, Node 22 runtime)
  src/core.ts              operations shared by UI, Rovo and MCP
  src/actions.ts           Rovo action / MCP tool handlers
  src/resolvers.ts         UI resolver
  src/frontend/            UI Kit: issue panel, project page
  src/confluence/          storage-format templates (Wrap, observation report)
  src/prompts/             agent prompts
  src/engine/              copy of shared/ (npm run sync:engine)
  static/wrap/             Custom UI (React + Vite) — Wrap story cards
shared/engine.ts           deterministic engine (progress, notes, matching, Wrap, report)
shared/demo.ts             seeded fictional demo dataset
backend/                   Dubidu API (Express 5 + Prisma 7 + PostgreSQL)
  src/routes/forge.ts      GET /api/forge/children, /children/:ref/{snapshot,progress,notes,matches,wrap}, /teachers
  src/lib/forgeAuth.ts     X-Forge-Key + rate limit
  src/lib/forgeSnapshot.ts anonymised presenter
  src/lib/llm.ts           free LLM gateway for the mobile app's Doobie chat & AI matching (Groq / Gemini / OpenRouter / Ollama)
  prisma/seed-codegeist.ts same demo data into PostgreSQL
  tests/forge.test.ts      engine tests
skill.md                   open-source skill for MCP clients
docs/                      Devpost write-up, setup guide
```

## Install (judges)

1. Open the **[installation link](https://developer.atlassian.com/console/install/01617062-f6cb-4d0c-a44e-0e84bd9a57f9?signature=AYABeFJvmnoAMUzBDvy2GbTz2agAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBI0k24574Kp3jqScH%2FGtqjwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDKmDKCmrCArlsF71OgIBEIA7F3wzTVwCuLYfVssWzLft9uAAk5ToyURE6QtOREPpAV676oSHWSvPJ4msmHnSHibNNCR%2BISjomPs4AngAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgEpvjj%2BR6w3Ul7lKHJxmCcrAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM4EBz%2BF5Ne27S1gsGAgEQgDvPoTqdEk1j1jc56ozQ%2BliDk5NvmE%2BIcAQkda3p8uNSCC6eDljSneJuY0KtsvjBfoGtOOzAV%2Fsx7Ih82wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAd3%2BDC%2Fmx%2B%2BDffhl6AbYAYQAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxVw3HODjwJ12gt6QgCARCAO4lKdd5IfE41MQoI%2BDSlb%2BRfAYhDAomPaX5SnMzYDTvbwcL0OKO8fR8UaJon7fDA6J%2BfwY1m86%2FF5sngAgAAAAAMAAAQAAAAAAAAAAAAAAAAABGw%2FtEZgXwk3dK%2FvvF0sk3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADITZtmxdceHrQT%2BB%2B3%2FwnN5MEtPWHl0POnU72x9%2BTlXJYQTXVynlHnfCrCNt3HsBBebeF5iEOJOVg9KtMfqLioL3tU%3D&product=confluence&product=jira)** (also in the Devpost submission) and install on a site with **Jira, Confluence and Rovo** enabled. Approve the requested scopes.
2. In Jira, create (or open) any issue — ideally of type *Child Case* — whose summary contains a demo reference, e.g. **`DBD-12 · Child Case`**. The **Dubidu Child Context** panel links it automatically (or use the *Link child* form in the panel).
   Demo children: **DBD-12** (Elementary Grade 2 · ADHD & sensory regulation · 42 sessions), **DBD-07** (Kindergarten · speech delay · 38 sessions), **DBD-21** (Grade 5 · autism support · 3 sessions → compact Wrap).
3. Click **Generate Wrap** → step through the cards → **Share to Confluence** (a Jira comment links the page). The full illustrated story is in the issue's **••• → Dubidu Wrap**. The app creates the Confluence space **Child Cases** (key `CHILD`) on first use; if your user/app cannot create spaces, create one with key `CHILD` and retry.
4. Click **Ask Doobie** (or open Rovo Chat → *Doobie Case Assistant*) and try the conversation starters:
   *Summarize this child's progress over the last month* · *Find a replacement shadow teacher for this child* · *Create this year's Wrap for the parents* · *Draft an observation report in Confluence*.
5. Project sidebar → **Dubidu Cases** shows all children and their linked issues.
6. MCP (optional): an admin enables external MCP clients for the app (Atlassian Administration → Apps → Sites → Connected apps), then follow [`skill.md`](skill.md).

No external account, API key or backend is needed: the app runs in demo mode out of the box.

## Develop & deploy

Requires Node **≥ 22.23.4** (or ≥ 24.22.1) and the Forge CLI (`npm i -g @forge/cli`).

```bash
cd forge
npm install
forge login                       # Atlassian API token
forge register                    # writes your app.id into manifest.yml
npm run predeploy                 # sync engine + build the Wrap Custom UI
forge deploy -e development
forge install --site <your-site>.atlassian.net --product jira
forge install --site <your-site>.atlassian.net --product confluence
```

Live data (optional):

```bash
forge variables set -e production DUBIDU_API_URL https://dubidu-api.vercel.app
forge variables set -e production --encrypt DUBIDU_API_KEY <same value as FORGE_API_KEY on the backend>
```

Backend: `cd backend && npm install && npx prisma migrate deploy && npm run db:seed:codegeist`, set `FORGE_API_KEY` on Vercel. Tests: `npm run test:forge`.

Distribution: `npm run deploy:prod` → developer console → *Distribution* → *Start sharing* → copy the installation link.

## Free AI (no paid API needed)

* **In Atlassian**, all conversational AI runs on **Rovo** — the Doobie agents use the LLM included with Rovo, so the Forge app has no AI bill and no external AI calls.
* **In the Dubidu mobile app**, the Doobie chat and AI smart-matching now go through [`backend/src/lib/llm.ts`](backend/src/lib/llm.ts), an OpenAI-compatible gateway that prefers free providers — **Groq** (Llama 3.3 70B), **Google Gemini 2.5 Flash** (free tier), **OpenRouter** `:free` models or a local **Ollama** — with automatic fail-over and a rule-based fallback. Anthropic remains an optional paid last option.

## AI use & third-party declaration

* Development was assisted by **Claude Code** (Anthropic). All design decisions, field research and product direction are the team's own.
* Runtime AI: **Atlassian Rovo** (agents & actions). Optional in the mobile backend: Groq / Google Gemini / OpenRouter / Anthropic APIs, used under their terms.
* Mascot *Doobie* artwork is the team's own Dubidu asset. No stock photos or copyrighted music.
* Open-source dependencies: Atlassian Forge SDKs, React, Vite, Express, Prisma (licences in their packages).
* All children, teachers, psychologists and quotes in the demo data are **fictional**.

The Forge app (folder `forge/`, `shared/`, `skill.md`, the `/api/forge` backend routes and the free-LLM gateway) was built during the Codegeist 2026 submission period. It extends the team's existing Dubidu backend.

## License

MIT for the Forge app, `shared/` and `skill.md`.
