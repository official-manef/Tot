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
