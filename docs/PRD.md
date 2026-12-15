# PRD — Pilih Prioritas v2

**Pemilik produk:** Rahman. **Status:** v2 awal (15 Des 2026). **Hosting:** belum ditentukan, keputusan Rahman.

## Masalah
"Semuanya prioritas." Daftar panjang membuat orang menunda memilih, lalu bekerja sambil merasa bersalah pada hal lain.

## Pengguna
Rahman dan orang yang ia bagikan tautan atau daftarnya. Berbahasa Indonesia, kebanyakan memakai HP.

## Lingkup v2
- Kenalan lewat 9 pertanyaan ketuk (profil + nilai), boleh dilewati.
- Daftar item dengan tag ketuk. Bisa tempel banyak, impor daftar JSON, tunda, pecah, dan ubah nama.
- Anggaran menit menentukan jumlah pertanyaan. Pertanyaan dipilih secara aktif. Checkpoint tiap 5 jawaban.
- Hasil berisi fokus k teratas, nilai Yakin/Konsisten, pendorong pilihan, Markdown untuk `NOW.md`, berbagi JSON, dan gabung hasil beberapa orang.
- Fokus berisi ritme, rencana blok, timer, pertanyaan perasaan setelah blok, keputusan jeda/ganti/selesai, saran kesehatan, dan penghitung air.
- Gamifikasi (XP, level, lencana) dan 100 kutipan dengan nada adaptif.
- BYOK AI opsional.

## Di luar lingkup
Akun, sinkron antarperangkat, notifikasi push dari server, jadwal salat otomatis, dan pemakaian kunci AI dari server.

## Kriteria penerimaan (bukti 15 Des 2026)
- [x] Engine: 17 tes Rust, termasuk pengguna simulasi berderau yang menemukan 2 dari 3 item teratas sebenarnya dalam ≤ 40 pertanyaan.
- [x] API: 2 tes Axum (`/health`, `/v1/engine`).
- [x] WASM + konten: 8 tes Bun (urutan, checkpoint, plan/break/tone/merge, tepat 100 kutipan unik).
- [x] Alur penuh di Chromium desktop 1280 px dan iPhone 13 tanpa error konsol. 3 teratas sesuai urutan "benar" simulasi, dan checkpoint muncul.
- [ ] Uji dengan pengguna nyata (Rahman + 2 orang).
- [ ] Keputusan hosting (Vercel/Cloudflare/Node) dan akses privat.
- [ ] Uji BYOK dengan kunci asli tiap penyedia (belum diuji: belum ada kunci di sesi pembuatan).
