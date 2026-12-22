# Frontend contract (untuk Joce)

Satu repo = **satu Forge app** = **satu `forge/manifest.yml` + satu `app.id`**. Jangan buat `forge create` baru: app kedua punya app id lain, agent & MCP tidak akan terhubung ke UI-mu.

## Pembagian file

| Milik | File | Catatan |
|---|---|---|
| Frontend (Joce) | `forge/src/frontend/panel.tsx` | UI Kit issue panel — boleh diganti total |
| Frontend (Joce) | `forge/src/frontend/projectPage.tsx` | UI Kit project page |
| Frontend (Joce) | `forge/static/wrap/**` | Custom UI Wrap (React + Vite), output `static/wrap/build` |
| Frontend (Joce) | `forge/src/confluence/templates.ts` | tampilan halaman Confluence (storage format) — hanya HTML, datanya tetap dari argumen |
| Backend (Saras) | `forge/manifest.yml`, `forge/src/{core,actions,resolvers,index}.ts`, `forge/src/services/**`, `forge/src/data/**`, `forge/src/prompts/**`, `shared/**`, `backend/**` | ubah lewat diskusi |
| Generated | `forge/src/engine/*`, `backend/src/lib/engine/*` | **jangan diedit** — salinan `shared/` (`npm run sync:engine`) |

Kalau UI-mu butuh resource/modul baru di manifest (mis. gambar, modul baru), kabari supaya manifest diubah di satu tempat.

## Resolver API (`invoke(name, payload)` dari `@forge/bridge`)

Semua resolver mengembalikan `{ ok: true, data } | { ok: false, error: string }`. Tampilkan `error` apa adanya (sudah ramah pengguna). Issue key **tidak perlu** dikirim: diambil dari context Jira (payload `issueKey` diabaikan demi keamanan).

| Name | Payload | `data` |
|---|---|---|
| `getPanel` | `{}` | `{ linked: false, children[], dataMode, warning? }` atau `{ linked: true, issueKey, linkedVia, progress, notes, children[], dataMode }` |
| `linkChild` | `{ childRef: "DBD-12" \| null }` | `{ issueKey, childRef }` (null = unlink). Butuh izin Edit Issue |
| `listCases` | `{}` (project page) | `{ projectKey, issues[{key,summary,status,assignee,childRef}], children[], dataMode }` |
| `getWrap` | `{ childRef?, year? }` (di modal: dari modal context) | `{ wrap, nickname, savedPage: {id,url,title} \| null, meta }` |
| `shareWrap` | `{ childRef?, year? }` | hasil `generateChildWrap`: `{ confluencePage: {id,url,title,created}, jiraComment, stats, … }` |
| `draftObservation` | `{ childRef?, psychologistNotes? }` | `{ confluencePage, jiraComment, findings[], recommendations[], homeNotes[], sources[], period }` |

Tipe lengkap ada di `shared/engine.ts` (`ProgressResult`, `SessionNote`, `WrapResult`, `WrapCard`, `ChildSummary`).

`progress` (dipakai panel): `childRef, initials, schoolLevel, primaryNeeds[], activeTeacher, phase, period{from,to,days}, sessionCount, totalSessionsAllTime, overallAverage, aspects[{aspect, latest, average, change, trend: up|down|flat, target, belowTarget, series[{session,date,value}] (maks 8)}], attention{flagged, items[], session, date}, summary`.

`wrap.cards[]` (dipakai story): `id` = `intro | numbers | skill | moments | mood | themes | team | next | outro`, `title`, `narrative`, `data` (isi per kartu: lihat `buildWrap` di `shared/engine.ts`). Kartu `skill` dan `themes` tidak ada saat `wrap.compact` (< 4 sesi). **Semua angka sudah dihitung — UI tidak boleh menghitung ulang/mengarang angka.**

## Membuka hal lain dari UI
- Rovo Chat: `rovo.open({ type: "forge", agentKey: "doobie-case-assistant", agentName: "Doobie Case Assistant", prompt })` — bungkus dengan `.catch()` (gagal bila Rovo belum aktif).
- Modal Wrap dari UI Kit: `new Modal({ resource: "wrap-ui", size: "max", context: { childRef, issueKey } }).open()`.
- Link keluar dari Custom UI: `router.open(url)` (iframe Custom UI disandbox; `target=_blank`/`window.print()` bisa diblokir).
- `@forge/bridge` di Custom UI **di-import lazy** (lihat `static/wrap/src/main.tsx`) supaya `npm run dev` lokal tetap jalan.

## Privasi (wajib di UI)
Tampilkan anak hanya dengan **ref + inisial** (nickname hanya di Wrap untuk orang tua). Jangan menambah field nama lengkap, kontak, alamat, atau rekam medis. Sertakan teks "not a medical diagnosis" di tampilan progres.
