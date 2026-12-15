# Untuk agent

1. Baca [README](README.md), lalu [docs/algoritma.md](docs/algoritma.md) jika menyentuh `engine/`, dan [docs/PRD.md](docs/PRD.md) untuk lingkup produk.
2. Matematika hanya ada di `engine/` (Rust). Jangan menyalin logika ranking atau aturan jeda ke TypeScript. Tambahkan op baru di `engine/src/lib.rs`, lalu jalankan `bun run engine:build` dan commit `static/engine.wasm`.
3. Data pengguna tetap di browser (localStorage). Kunci AI hanya di memori dan tidak pernah dikirim ke server aplikasi. Output AI adalah teks tidak tepercaya: batasi panjangnya, validasi tag, dan wajibkan ketukan pengguna untuk menerapkannya.
4. Sebelum melapor selesai, jalankan `bun run verify`. Untuk perubahan UI, uji juga alur penuh di viewport 320–390 px dan desktop.
5. Jangan menilai prioritas atas nama manusia. Lihat [skill](skill/pilih-prioritas/SKILL.md).
