# Pilih Prioritas

Urutkan prioritas dengan menjawab "ini atau itu", lalu fokus dengan ritme dan jeda yang diatur otomatis.

- **Pilih satu dari dua.** Mesin hitung Rust (Bradley–Terry–Davidson Bayesian) memilih pertanyaan yang paling banyak mengurangi keraguan, jadi waktu sedikit tetap efektif. Kamu bisa menjawab "sama penting".
- **Checkpoint setiap 5 jawaban.** Mesin mengecek nilai yang kamu katakan dan pilihanmu yang sebenarnya, pilihan yang berputar (A > B > C > A), dan jawaban yang janggal.
- **Kamu menentukan berapa menit.** Jumlah pertanyaan menyesuaikan kecepatanmu menjawab.
- **Fokus.** Tersedia Pomodoro, 50/10, 52/17, 90/20, Flowtime, dan blok pemanasan. Setelah tiap blok kamu memilih Lagi enak / Biasa / Jenuh / Capek, lalu aturan menentukan lanjut, ganti proyek, jeda panjang, atau selesai. Saran jeda: air putih, mata, peregangan, napas, jalan.
- **Gamifikasi tanpa rasa bersalah.** Ada XP, level, lencana, dan penghitung air. Tidak ada hukuman karena melewatkan hari.
- **Nada menyesuaikan.** 100 kutipan dalam nada lembut, seimbang, atau tegas, dipilih dari profilmu dan perilakumu belakangan ini.
- **BYOK AI (opsional).** Bisa memakai OpenAI, Anthropic, Gemini, atau OpenRouter dengan kuncimu sendiri untuk "Tanya aku" (pertanyaan ini-atau-itu per item), "Pecah", dan dorongan personal. Kunci hanya ada di memori tab.
- **Local-first.** Data tersimpan di browser. Daftar dan hasil bisa dibagikan sebagai JSON, dan hasil beberapa orang bisa digabung (Borda + Kendall W).

Rincian matematikanya ada di [docs/algoritma.md](docs/algoritma.md). Panduan untuk agent AI ada di [skill/pilih-prioritas/SKILL.md](skill/pilih-prioritas/SKILL.md).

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
| `bun run dev:api` | API Rust opsional di `127.0.0.1:8788` (`GET /health`, `POST /v1/engine`) |

`static/engine.wasm` ikut di-commit supaya web bisa dibangun tanpa Rust. CI memastikan file itu sama dengan hasil kompilasi sumbernya.

## Struktur

```
engine/            Mesin hitung Rust: rank.rs (model, pertanyaan, checkpoint), planner.rs (fokus, jeda, nada), merge.rs
backend/           Axum: /health dan /v1/engine (memakai crate engine yang sama)
src/lib/engine/    Pemuat WASM dan tipe
src/lib/components Layar: Kenali → Daftar → Waktu → Pilih → Hasil → Fokus
src/lib/content/   Tag, pertanyaan kenalan, saran jeda, 100 kutipan
src/lib/ai/        BYOK (browser memanggil penyedia langsung)
```

Dibuat dari [template-svelte-rust-starter](https://github.com/rahmanef63/template-svelte-rust-starter) profil `rust` (lihat `starter-origin.json`).
