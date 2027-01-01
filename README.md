# Pilih Prioritas

Urutkan prioritas dengan menjawab "this or that", lalu fokus dengan ritme dan jeda yang diatur otomatis.

- **Pilih satu dari dua.** Mesin hitung Rust (Bradley–Terry–Davidson Bayesian) memilih pertanyaan yang paling banyak mengurangi keraguan, jadi waktu sedikit tetap efektif. Kamu bisa menjawab "sama penting".
- **Checkpoint setiap 5 jawaban.** Mesin mengecek nilai yang kamu katakan dan pilihanmu yang sebenarnya, pilihan yang berputar (A > B > C > A), dan jawaban yang janggal.
- **Kamu menentukan berapa menit.** Jumlah pertanyaan menyesuaikan kecepatanmu menjawab.
- **Fokus.** Tersedia Pomodoro, 50/10, 52/17, 90/20, Flowtime, dan blok pemanasan. Setelah tiap blok kamu memilih Lagi enak / Biasa / Jenuh / Capek, lalu aturan menentukan lanjut, ganti proyek, jeda panjang, atau selesai. Saran jeda: air putih, mata, peregangan, napas, jalan.
- **Gamifikasi tanpa rasa bersalah.** Ada XP, level, lencana, dan penghitung air. Tidak ada hukuman karena melewatkan hari.
- **Nada menyesuaikan.** 100 kutipan dalam nada lembut, seimbang, atau tegas, dipilih dari profilmu dan perilakumu belakangan ini.
- **Login Google + Convex.** Data tersinkron per akun. Tanpa login, aplikasi tetap jalan local-first di browser.
- **AI di server.** AI bawaan (Ollama, model diatur lewat env) dengan batas harian dan per menit, atau kunci sendiri (OpenAI, Anthropic, Gemini, OpenRouter, Ollama) yang disimpan terenkripsi AES-256-GCM dan tidak pernah dikirim balik ke browser. AI dipakai untuk "Tanya aku", "Pecah", dan dorongan personal.
- **Dua bahasa otomatis.** Bahasa Indonesia atau Inggris dipilih dari pilihanmu, negara asal IP (header edge Vercel), lalu bahasa browser. Bot mesin pencari tidak pernah dialihkan; setiap bahasa punya URL kanonis sendiri (`/id` dan `/en`), dengan `/` mengalihkan pengunjung Inggris secara permanen ke `/en`.
- **SEO, GEO, dan AEO.** Beranda dan halaman "cara kerja" dirender di server, lengkap dengan JSON-LD (WebSite, WebApplication, Organization, HowTo, FAQPage, TechArticle, Breadcrumb), canonical diri, hreflang timbal balik, Open Graph, `sitemap.xml`, `robots.txt` yang mengizinkan mesin jawaban AI, serta `llms.txt` dan `llms-full.txt`.
- **PWA.** Bisa dipasang ke layar utama (tombol Pasang, shortcut, screenshot). Service worker membuat `/app` dan mesin hitungnya tetap jalan offline.
- **Berbagi.** Daftar dan hasil bisa dibagikan sebagai JSON, dan hasil beberapa orang bisa digabung (Borda + Kendall W).

Rincian matematikanya ada di [docs/algoritma.md](docs/algoritma.md). Deploy dan keamanan: [docs/deploy.md](docs/deploy.md). Panduan untuk agent AI ada di [skill/pilih-prioritas/SKILL.md](skill/pilih-prioritas/SKILL.md).

## Menjalankan

Butuh [Bun](https://bun.sh) dan Node.js sesuai `.node-version`. Rust hanya perlu jika mengubah mesin hitung.

```sh
bun install
bun run dev          # http://localhost:5173
```

| Perintah | Fungsi |
| --- | --- |
| `bun run engine:build` | Kompilasi `engine/` ke `static/engine.wasm` (butuh target `wasm32-unknown-unknown`) |
| `bun run test` | Tes Rust (engine + API) dan tes TypeScript (WASM, konten) |
| `bun run verify` | Cek tipe, Clippy/rustfmt, semua tes, build |
| `bun run convex:dev` | Convex lokal/dev (butuh akun Convex) |
| `bun run dev:api` | API Rust opsional di `127.0.0.1:8788` (`GET /health`, `POST /v1/engine`) |

`static/engine.wasm` ikut di-commit supaya web bisa dibangun tanpa Rust. CI memastikan file itu sama dengan hasil kompilasi sumbernya.

## Struktur

```
engine/            Mesin hitung Rust: rank.rs (model, pertanyaan, checkpoint), planner.rs (fokus, jeda, nada), merge.rs
backend/           Axum: /health dan /v1/engine (memakai crate engine yang sama)
src/lib/engine/    Pemuat WASM dan tipe
src/lib/components Layar: Kenali → Daftar → Waktu → Pilih → Hasil → Fokus
src/lib/content/   Tag, pertanyaan kenalan, saran jeda, 100 kutipan
src/convex/        Convex: sync, ai (kuota + Ollama), byok (AES-GCM), auth.config
src/lib/server/auth Login Google OIDC (dari template)
```

Gaya visual mengikuti [Saga Engine](https://github.com/official-manef/saga-engine): garis tinta tebal, bayangan keras, langit pastel, permata pixel, font Pixelify Sans dan Outfit (di-host sendiri), supaya nanti bisa digabung dengan SSO Saga.

Dibuat dari [template-svelte-rust-starter](https://github.com/rahmanef63/template-svelte-rust-starter) profil `rust` (lihat `starter-origin.json`).
