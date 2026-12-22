# Runbook: branch, push, gabung frontend Joce, deploy, submit

Semua perintah dijalankan dari folder repo `DUBIDU-CODEGEIST`.

## A. Push branch `backend` (manual)

Repo GitHub masih **kosong** (belum ada commit). Kalau yang di-push pertama kali adalah `backend`, GitHub akan menjadikan `backend` sebagai default branch. Jadi buat `main` kosong dulu.

```bash
cd ~/Documents/dubidu-backend-db/DUBIDU-CODEGEIST
git status                     # pastikan: "No commits yet", branch main
git commit --allow-empty -m "chore: initial commit"
git push -u origin main
git switch -c backend
git add -A
git status                     # cek: TIDAK ada .env, node_modules, build/, src/generated/
git commit -m "feat: Dubidu Case Context Forge app + /api/forge backend + free LLM gateway"
git push -u origin backend
```

Di GitHub: Settings → Branches → pastikan default branch = `main`.

## B. Jalankan app sekarang (tanpa menunggu Joce)

Folder `forge/` sudah berisi UI yang berfungsi (panel, project page, Wrap), jadi app bisa di-deploy dan direkam sekarang. UI Joce nanti menggantikan/merapikan file UI-nya saja.

1. Node ≥ 24.22.1 → `node -v` (update: `brew upgrade node` atau `nvm install 24 && nvm use 24`)
2. `npm i -g @forge/cli`
3. `forge login` (email + API token dari https://id.atlassian.com/manage-profile/security/api-tokens)
4. Site dev berisi Jira + Confluence + Rovo: https://developer.atlassian.com/console/ → Create a development site
5. ```bash
   cd forge
   npm install
   forge register                 # nama: Dubidu Case Context → app.id di manifest.yml terisi
   npm run predeploy              # sync engine + build Custom UI Wrap
   forge deploy -e development
   forge install --site NAMA-SITE.atlassian.net --product jira
   forge install --site NAMA-SITE.atlassian.net --product confluence
   ```
6. Commit perubahan `app.id`:
   ```bash
   cd ..
   git add forge/manifest.yml
   git commit -m "chore: register Forge app id"
   git push
   ```
7. Uji di Jira: buat issue dengan summary `DBD-12 · Child Case` → panel **Dubidu Child Context** → Generate Wrap → Share to Confluence → Ask Doobie.
8. Saat develop: `forge tunnel` (perubahan kode langsung terlihat tanpa deploy). Log error: `forge logs -e development`.

## C. Saat frontend Joce sudah ada

Joce sebaiknya **branch dari `backend`**, bukan dari `main` yang kosong, supaya manifest, resolver dan app id yang sama ikut terbawa. Kontraknya ada di `docs/FRONTEND-CONTRACT.md`.

Joce:
```bash
git fetch origin
git switch -c frontend origin/backend
# ganti/rapikan: forge/src/frontend/*.tsx, forge/static/wrap/**, forge/src/confluence/templates.ts
cd forge && npm install && npm run predeploy && forge deploy -e development
git add -A && git commit -m "feat: frontend UI" && git push -u origin frontend
```

Kalau Joce sudah terlanjur membuat project Forge sendiri (`forge create`), **jangan pakai manifest/app id miliknya**. Salin hanya file UI-nya ke path di atas dan sesuaikan `invoke(...)` dengan tabel di FRONTEND-CONTRACT.md.

Gabung ke `main` lewat Pull Request di GitHub:
1. PR `backend` → `main` → merge.
2. PR `frontend` → `main`. Kalau ada konflik di `forge/manifest.yml`, ambil versi `backend` lalu tambah modul/resource milik Joce.

Setelah merge:
```bash
git switch main && git pull
cd forge && npm install && npm run predeploy && forge deploy -e production
```

## D. Next step menuju submit (urut prioritas)

1. `forge deploy -e production`, lalu `forge install -e production --site NAMA-SITE.atlassian.net --product jira` (dan `--product confluence`).
2. Developer console → app → **Distribution** → isi form → **Start sharing** → salin **installation link** → coba instal di site lain/bersih.
3. Admin site: izinkan MCP (admin.atlassian.com → Apps → Sites → Connected apps), lalu tes Claude Desktop ke `https://mcp.atlassian.com/forge/<APP_ID>`.
4. Rekam video < 5 menit (naskah di `docs/DEVPOST.md`), upload YouTube **Public**.
5. Isi Devpost: teks + bonus write-up dari `docs/DEVPOST.md`, ganti `<INSTALL_LINK>`, `<YOUTUBE_LINK>`, `<APP_ID>`, link repo, kategori Specialized Industries, centang Best Agents + Best MCP.
6. Opsional (kalau masih ada waktu): mode live backend. Langkahnya:
   - `cd backend && npx prisma migrate deploy && npm run db:seed:codegeist` dengan `DATABASE_URL` Neon.
   - Set `FORGE_API_KEY` (dan `GROQ_API_KEY`) di Vercel, lalu redeploy.
   - Set variable di Forge:
     ```bash
     forge variables set -e production DUBIDU_API_URL https://dubidu-api.vercel.app
     forge variables set -e production --encrypt DUBIDU_API_KEY <FORGE_API_KEY>
     ```
   - `forge deploy -e production`.

   Kalau URL backend bukan `dubidu-api.vercel.app`, ubah juga `permissions.external.fetch.backend` di manifest. Perubahan ini butuh upgrade instalasi.

## E. Kalau ada error

| Gejala | Penyebab / solusi |
|---|---|
| `Unsupported Node.js version` | Node < 24.22.1 → update Node |
| Deploy gagal `resource wrap-ui ... build not found` | belum `npm run predeploy` |
| Panel: "No Dubidu child linked" | summary tidak berisi `DBD-12`, pakai form Link child |
| Share to Confluence gagal soal space | buat space Confluence dengan key `CHILD`, coba lagi |
| Ask Doobie tidak membuka chat | Rovo belum aktif di site (admin.atlassian.com → Rovo) |
| Agent tidak muncul di Rovo | tunggu 1–2 menit setelah deploy; `forge install --upgrade` |
| Backend live 401 | `FORGE_API_KEY` di Vercel ≠ `DUBIDU_API_KEY` di Forge |
