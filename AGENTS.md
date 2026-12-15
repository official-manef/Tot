# Untuk agent

1. Baca [README](README.md), lalu [docs/algoritma.md](docs/algoritma.md) jika menyentuh `engine/`, dan [docs/PRD.md](docs/PRD.md) untuk lingkup produk.
2. Matematika hanya ada di `engine/` (Rust). Jangan menyalin logika ranking atau aturan jeda ke TypeScript. Tambahkan op baru di `engine/src/lib.rs`, lalu jalankan `bun run engine:build` dan commit `static/engine.wasm`.
3. Data lokal di localStorage, tersinkron ke Convex hanya untuk pengguna yang login. Kunci AI hanya ada di env Convex atau terenkripsi di tabel `byokKeys`, dan tidak pernah dikirim ke browser atau log. AI hanya menjalankan tugas tetap di `src/convex/prompts.ts`. Jangan menambah endpoint prompt bebas. Output AI tetap teks tidak tepercaya. Lihat [docs/deploy.md](docs/deploy.md).
4. Sebelum melapor selesai, jalankan `bun run verify`. Untuk perubahan UI, uji juga alur penuh di viewport 320–390 px dan desktop.
5. Jangan menilai prioritas atas nama manusia. Lihat [skill](skill/pilih-prioritas/SKILL.md).
