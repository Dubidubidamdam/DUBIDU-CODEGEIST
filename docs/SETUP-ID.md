# Panduan cepat deploy & submit (Bahasa Indonesia, untuk tim)

Deadline resmi: **Rabu 23 Des 2026 jam 03.00 WIB** (22 Des 12.00 PT). Target submit: 01.00 WIB.

## 0. Syarat
- Node **≥ 22.23.4** atau **≥ 24.22.1** (Forge CLI menolak Node 24.18). Cek: `node -v`. Update: `brew upgrade node` atau `nvm install 24`.
- `npm i -g @forge/cli`
- API token Atlassian: https://id.atlassian.com/manage-profile/security/api-tokens

## 1. Site developer (sekali)
```bash
forge login
```
Buat site dev gratis berisi Jira + Confluence + Rovo: https://developer.atlassian.com/console/ → *Create site* (atau `forge site provision` bila tersedia di CLI).

## 2. Register & deploy
```bash
cd forge
npm install
forge register            # ketik nama "Dubidu Case Context" — app.id di manifest otomatis diganti
npm run predeploy         # salin engine + build Custom UI Wrap
forge deploy -e development
forge install --site NAMA.atlassian.net --product jira
forge install --site NAMA.atlassian.net --product confluence   # bila diminta
```
Uji: buat issue Jira dengan summary `DBD-12 · Child Case` → panel **Dubidu Child Context** muncul di issue.

## 3. Production + installation link (WAJIB untuk juri)
```bash
forge deploy -e production
```
developer.atlassian.com/console → app **Dubidu Case Context** → **Distribution** → isi form singkat (privacy: "no personal data stored; demo data fictional") → **Start sharing** → salin **installation link** → coba instal di site bersih.

## 4. (Opsional) data asli dari backend
```bash
# backend
cd backend && npm install
npx prisma migrate deploy && npm run db:seed:codegeist
# set FORGE_API_KEY di Vercel (openssl rand -hex 32), lalu redeploy backend
# forge
forge variables set -e production DUBIDU_API_URL https://dubidu-api.vercel.app
forge variables set -e production --encrypt DUBIDU_API_KEY <nilai FORGE_API_KEY>
forge deploy -e production
```
Tanpa langkah ini app tetap jalan dengan **data demo bawaan** (angka sama persis dengan seed).

## 5. MCP (bonus kedua)
Admin site: **admin.atlassian.com → Apps → Sites → (site) → Connected apps → Dubidu Case Context → izinkan MCP client**.
Claude Desktop → Settings → Connectors → Add custom connector → `https://mcp.atlassian.com/forge/<APP_ID>` (APP_ID = UUID di `app.id` manifest). Lihat `skill.md`.

## 6. AI gratis untuk app mobile (Doobie chat & smart matching)
Isi salah satu di env backend (Vercel):
- `GROQ_API_KEY` — gratis, https://console.groq.com/keys (Llama 3.3 70B, paling cepat) ← rekomendasi
- `GEMINI_API_KEY` — gratis, https://aistudio.google.com/apikey (Gemini 2.5 Flash, bagus untuk Bahasa Indonesia)
- `OPENROUTER_API_KEY` — model `:free`
Boleh isi lebih dari satu → otomatis fail-over. Di Jira/Confluence AI-nya pakai **Rovo** (sudah termasuk, gratis).

## 7. Checklist Devpost
- [ ] Installation link (langkah 3) · [ ] Video < 5 menit di YouTube publik, tanpa musik berhak cipta
- [ ] Teks dari `docs/DEVPOST.md` · [ ] Kategori: Apps for Specialized Industries
- [ ] Bonus: Best Agents + Best MCP (write-up ada di `docs/DEVPOST.md`)
- [ ] Link repo + `skill.md` · [ ] AI declaration
