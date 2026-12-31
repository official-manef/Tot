# Deploy: Convex + Vercel + Google sign-in

## Arsitektur keamanan

| Rahasia | Disimpan di | Tidak pernah ada di |
| --- | --- | --- |
| `OLLAMA_API_KEY` (AI bawaan) | Env Convex | Vercel, browser, Git, log |
| `BYOK_ENCRYPTION_KEY` | Env Convex | Vercel, browser, Git |
| Kunci API pengguna (BYOK) | Tabel Convex `byokKeys`, terenkripsi AES-256-GCM, AAD = akun + penyedia | Browser (setelah disimpan), respons API, log |
| `AUTH_CLIENT_SECRET`, `AUTH_SESSION_SECRET` | Env Vercel (Sensitive) | Convex, browser |

- Semua fungsi Convex memeriksa identitas Google yang terverifikasi. Pemilik data diambil dari token, bukan dari browser.
- AI hanya menjalankan tiga tugas tetap (`split`, `grill`, `coach`) dengan prompt di server. Klien tidak bisa mengirim prompt bebas, jadi kunci bersama tidak bisa dipakai sebagai chatbot umum.
- Batas AI bawaan per orang per hari (`AI_USER_DAILY`), per menit (`AI_USER_PER_MINUTE`), dan batas total aplikasi per hari (`AI_GLOBAL_DAILY`). Kuota dicatat atomik sebelum memanggil model. Output dibatasi `AI_MAX_OUTPUT_TOKENS`.
- Pesan error dari penyedia disaring sehingga kunci tidak pernah ikut terkirim.
- Sesi login memakai cookie terenkripsi A256GCM, `HttpOnly`, dengan masa berlaku maksimal 1 jam (dari template). CSP ketat, HSTS, `X-Frame-Options: DENY`.
- Cookie sesi (A256GCM) dan kunci BYOK di server (AES-256-GCM) terenkripsi. Snapshot `localStorage` di browser (`pilih-prioritas:v2` dan `pilih-prioritas:v2:<scope>`) tersimpan plaintext di perangkat; tidak dienkripsi untuk profil browser bersama.

## Langkah

1. **Google OAuth client** (Google Cloud Console → APIs & Services → Credentials → OAuth client ID → Web application). Isi redirect URI `https://<domain-vercel>/auth/callback`.
2. **Convex**: buat project, isi env sesuai [.env.convex.example](../.env.convex.example), lalu buat Production Deploy Key dan simpan sebagai `CONVEX_DEPLOY_KEY` (Production, Sensitive) di Vercel. Build Vercel (`vercel.json` → `scripts/vercel-build.mjs`) menjalankan `convex deploy` sebelum build web, hanya untuk Production.
3. **Vercel**: import repo, framework SvelteKit, lalu isi env sesuai [.env.vercel.example](../.env.vercel.example). `DEPLOY_TARGET` tidak perlu diisi (default `vercel`).
4. **Cek**: buka situs → Masuk → Pengaturan menampilkan email, sinkron "tersimpan di akunmu", AI bawaan dengan sisa kuota, lalu tekan "Tes AI".

Membuat secret acak (jalankan di terminal pribadi, jangan tempel hasilnya di chat):

```sh
bun -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

## Rotasi

- `OLLAMA_API_KEY`: ganti di env Convex. Tidak perlu deploy ulang.
- `BYOK_ENCRYPTION_KEY`: mengganti kunci ini membuat kunci pengguna lama tidak bisa dibuka, jadi pengguna harus menyimpan ulang kuncinya. `keyVersion` disiapkan untuk rotasi bertahap.
- `AUTH_SESSION_SECRET`: mengganti kunci ini mengeluarkan semua sesi aplikasi.

## Produksi saat ini (16 Des 2026)

| Bagian | Nilai |
| --- | --- |
| Convex | team `rahman-fakhrul`, project `tot`, deployment production `polite-llama-648` (`https://polite-llama-648.convex.cloud`) |
| Vercel | team `manef`, project `tot`, domain `tot.manef.dev` (utama) dan `tot-lemon.vercel.app` |
| DNS | Cloudflare `manef.dev`: CNAME `tot` ke Vercel, DNS only |
| Google OAuth | project `tot-app`, client "Tot Web", consent screen status Testing |

Vercel hanya membangun commit yang penulisnya anggota team `manef`. Commit di repo ini memakai identitas `official-manef`.
Deploy fungsi Convex: otomatis di build Vercel Production saat `CONVEX_DEPLOY_KEY` ada. Cadangan: MSO koneksi `manef/convex/tot-prod`, operasi `convex.project.deploy`. Panduan langkah untuk ekstensi Chrome: [handover-extension.md](handover-extension.md).

## Target Cloudflare Workers (opsional, terpisah dari produksi Vercel)

Deploy otomatis Git Vercel (termasuk `main` dan branch MF-12) dinonaktifkan lewat `vercel.json` (`git.deploymentEnabled`) agar merge ke `main` tidak memicu redeploy Vercel lama atau `convex deploy -y` tanpa izin; deployment live Vercel saat ini (`tot.manef.dev` pada `72f25e0f`) tetap utuh sebagai rollback. Default `DEPLOY_TARGET` tetap `vercel`, sementara Cloudflare opt-in:

```sh
DEPLOY_TARGET=cloudflare bun run build
DEPLOY_TARGET=cloudflare bunx vite preview --host 127.0.0.1 --port 4179 --strictPort
```

Preview lokal memakai workerd tanpa akun Cloudflare. `cloudflare.config.ts` menjaga `nodejs_compat`, `workersDev: false`, dan `previewUrls: false`.

File root `_headers` memberi `/service-worker.js` header `Cache-Control: no-cache, must-revalidate`, setara `vercel.json` di aset statis Workers. `/_app/env.js` dilayani handler Worker SvelteKit sebelum `hooks.server.ts`; mitigasinya adalah service worker yang mengambil dengan `cache: 'reload'` dan registrasi `updateViaCache: 'none'`.

Akun SaaS tetap terpisah: Vercel (`manef/tot`), Convex (`rahman-fakhrul/tot`, `polite-llama-648`), Google OAuth (`tot-app` / "Tot Web"), dan DNS/Worker Cloudflare. Build Cloudflare tidak menjalankan `convex deploy` dan tidak menerima `OLLAMA_API_KEY`, `BYOK_ENCRYPTION_KEY`, atau `CONVEX_DEPLOY_KEY`.

Langkah rollback jika Cloudflare pernah diaktifkan di `tot.manef.dev`:

1. Kembalikan DNS Cloudflare: CNAME `tot` ke Vercel, DNS-only.
2. Pastikan produksi Vercel di `main` tidak disentuh dan `DEPLOY_TARGET` tidak diisi.
3. Hapus custom domain/route Worker; biarkan `workersDev: false`.
4. Biarkan Convex `polite-llama-648` dan redirect URI Google OAuth tidak diubah.
5. Smoke-check live `/`, `/en`, `/app`, `/robots.txt`, dan `/auth/login`.
