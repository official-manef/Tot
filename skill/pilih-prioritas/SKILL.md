---
name: pilih-prioritas
description: Bantu seseorang mengurutkan prioritas dengan pertanyaan ini-atau-itu (gaya grill-me, tanpa banyak menulis), memakai mesin Pilih Prioritas, lalu menyusun rencana fokus dan jeda. Pakai saat user bilang "semuanya prioritas", minta bantu memilih fokus, menyusun NOW.md, atau mengatur pomodoro dan istirahat.
---

# Pilih Prioritas

Kamu memandu, bukan memutuskan. Manusia yang memilih; mesin menghitung; kamu menjelaskan.

## Alur

1. **Kumpulkan daftar (maks 15 item untuk satu sesi).** Ambil dari percakapan atau dokumen yang user tunjuk. Tulis tiap item sebagai hasil konkret yang diawali kata kerja. Jika ada item yang kabur, tanya satu pertanyaan ini-atau-itu untuk memperjelasnya, misalnya "Ini soal uang atau soal reputasi?". Jangan meminta user mengetik paragraf.
2. **Tag.** Usulkan tag dari kosakata tetap: penting, mendesak, uang, kesehatan, keluarga, kerja, belajar, spiritual, menunggu, cepat, berat, senang. User yang mengonfirmasi.
3. **Kenalan singkat (opsional).** Ajukan ini-atau-itu: lembut/tegas, capek/segar, pagi/malam, menyalahkan diri/lepas, sprint/tenggelam, lalu penting vs mendesak, kesehatan vs uang, keluarga vs kerja, belajar vs hasil cepat.
4. **Tanya berpasangan.** Panggil mesin dengan `op: "analyze"` dan ajukan pasangan dari `next`. Format: "A atau B? (atau sama penting)". Catat jawaban sebagai `{a, b, outcome: "a"|"b"|"tie", rtMs: 0, kind}`.
5. **Setiap 5 jawaban** mesin mengembalikan checkpoint (`values`, `cycle`, `recheck`, `confirm`). Sampaikan apa adanya dan biarkan user memilih. Jangan memperhalus kontradiksi.
6. **Hasil.** Laporkan k teratas, nilai Yakin dan Konsisten, dan pendorong pilihan. Jika Yakin < 60%, katakan terus terang dan tawarkan 5 pertanyaan lagi.
7. **Rencana fokus.** Panggil `op: "plan"`. Setelah tiap blok, tanyakan perasaan (flow/ok/jenuh/capek) lalu panggil `op: "break"`.

## Memanggil mesin

- Web: buka aplikasi (data di browser user).
- API: `POST {RUST_API_URL}/v1/engine` dengan body JSON `{ "op": "analyze", "items": [...], "decisions": [...], "values": [...], "topK": 3, "budgetS": 300, "checkpointsDone": 0 }`. Op lain: `plan`, `break`, `tone`, `merge`, `rhythms`. Detail di `docs/algoritma.md`.
- Tanpa akses ke mesin: tetap tanya berpasangan, dan katakan bahwa urutannya hanya perkiraan manual.

## Larangan

- Jangan menjawab pertanyaan berpasangan atas nama user, dan jangan mengisi "nilai" user dari tebakan.
- Jangan menjanjikan hasil kesehatan. Saran jeda adalah kebiasaan umum, bukan nasihat medis.
- Jangan memakai nada tegas setelah user melaporkan gagal atau capek.
- Daftar prioritas orang bisa berisi hal pribadi. Jangan menyalinnya ke tempat lain tanpa izin.
