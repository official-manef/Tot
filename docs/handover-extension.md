# Handover: setup production Tot (untuk Claude in Chrome)

Tempel seluruh blok di bawah ke Claude di ekstensi Chrome, di tab group yang sudah membuka Convex, Vercel, dan Google Cloud.

```
Lanjutkan setup production aplikasi "Tot" / Pilih Prioritas (repo GitHub official-manef/Tot) milik Rahman. Bahasa: Indonesia.

ATURAN
- Jangan pernah menampilkan nilai secret di chat. Jangan mengetik atau mengisi secret ke form: Rahman yang menyalin dan menempelnya sendiri. Nilai non-secret boleh dibaca dan diisi.
- Jangan membaca isi env yang sudah ada; cek lewat perilaku aplikasi, log build, atau daftar nama env saja.
- Jangan mengubah spreadsheet kredensial di Drive kecuali diminta. Nilai non-secret dicatat di sheet "tot" pada spreadsheet manef-cradential.
- Jangan menekan tombol hapus/rotate/revoke tanpa bertanya. Jika muncul dialog konfirmasi browser, minta Rahman menutupnya.

STATUS SAAT INI
- Kode terbaru sudah di main dan otomatis di-deploy Vercel (commit harus ber-author official-manef; itu sudah diatur di repo).
- Vercel: team manef, project tot, domain tot.manef.dev dan tot-lemon.vercel.app. Env Production sudah ada: AUTH_ENABLED, AUTH_PROVIDER, PUBLIC_CONVEX_URL, PUBLIC_SITE_URL, AUTH_CLIENT_ID, AUTH_SESSION_SECRET, AUTH_CLIENT_SECRET.
- Build Vercel memakai vercel.json → `node scripts/vercel-build.mjs`: kalau env CONVEX_DEPLOY_KEY ada dan ini build Production, skrip menjalankan `convex deploy` (fungsi Convex) lalu build web. Build Preview tidak pernah menyentuh Convex production.
- Convex: team rahman-fakhrul, project tot, deployment production polite-llama-648 (https://polite-llama-648.convex.cloud). Env sudah ada: BYOK_ENCRYPTION_KEY, OLLAMA_MODEL, OLLAMA_BASE_URL, OLLAMA_API_KEY, AUTH_CLIENT_ID.
- BELUM: fungsi Convex belum pernah di-deploy, jadi login/sinkron/AI di situs belum jalan.

TUGAS
1. Convex → project tot → pastikan deployment Production (polite-llama-648) yang dipilih → Settings → Deploy Keys → "Generate Production Deploy Key". Beri nama "vercel-tot". Minta Rahman MENYALIN key itu sendiri (formatnya diawali `prod:polite-llama-648|`).
2. Vercel → project tot → Settings → Environment Variables → Add: nama `CONVEX_DEPLOY_KEY`, environment HANYA Production, tandai Sensitive. Minta Rahman menempel nilainya sendiri, pastikan tidak ada spasi/baris baru di akhir. Simpan.
3. Vercel → Deployments → deployment Production terbaru → ⋯ → Redeploy (matikan "Use existing build cache"). Tunggu sampai Ready.
4. Buka log build deployment itu. Harus ada baris "Deploying Convex functions (production)…" lalu output convex deploy yang sukses. Kalau gagal, salin pesan error (tanpa secret) dan berhenti di sini.
5. Convex → polite-llama-648 → Functions: pastikan modul ai, byok, sync muncul. Data → tabel states, aiUsage, aiGlobal, byokKeys boleh masih kosong.
6. Google Cloud → project tot-app → Google Auth Platform → Audience: status masih Testing (hanya test user). Tanyakan Rahman: tambah test user lain, atau "Publish app" agar siapa pun bisa login. Jangan publish tanpa izin.
7. Uji di https://tot.manef.dev/app (atau https://tot-lemon.vercel.app/app jika DNS lokal belum beres):
   a. Tombol "Masuk" → login Google dengan official.manef@gmail.com → kembali ke /app.
   b. ⚙️ Pengaturan: tampil email, "Sinkron: tersimpan di akunmu".
   c. Bagian AI → "AI bawaan": tampil model dan sisa kuota (default 20/hari) → tekan "Tes AI" → harus muncul satu kalimat dorongan.
   d. Kalau error: Convex → Logs, cari error dari ai:run / sync:put. Laporkan pesannya tanpa secret.
8. Catat nilai NON-secret di sheet "tot": nama deployment Convex, URL Convex, domain Vercel, status consent screen, tanggal deploy key dibuat (bukan nilainya).

LAPORAN AKHIR (hanya ini): nama deployment Convex, URL Convex, domain Vercel, daftar NAMA env yang terisi di Vercel dan Convex (tanpa nilai), hasil langkah 7 (berhasil/gagal + pesan error), dan apa yang masih tertunda.
```

## Catatan

- Plugin MCP Convex di Claude hanya berisi panduan (runbook, guide). Plugin itu tidak bisa membuat deploy key atau men-deploy, jadi jalur deploy adalah build Vercel di atas.
- Jalur cadangan lewat MSO: koneksi `manef/convex/tot-prod` (method deployment). Isi `deploymentName` dengan `polite-llama-648`, tanpa `https://` dan tanpa `.convex.cloud`. Isi `deployKey` dengan production key utuh `prod:polite-llama-648|…` tanpa newline di akhir. Grant setup habis setelah 5 kali percobaan. Lalu jalankan `convex.project.deploy` dengan `projectPath` `/home/rahman/projects/manef/Tot`.
- Batas AI bawaan bisa diubah di env Convex: `AI_USER_DAILY`, `AI_USER_PER_MINUTE`, `AI_GLOBAL_DAILY`, `AI_MAX_OUTPUT_TOKENS` (lihat `.env.convex.example`).
