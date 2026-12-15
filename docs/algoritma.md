# Cara mesin hitung bekerja

Semua matematika ada di `engine/` (Rust). Browser menjalankannya sebagai WebAssembly
(`static/engine.wasm`); API Rust opsional menjalankan kode yang sama di `POST /v1/engine`.
Semua keputusan dihitung ulang dari jawaban yang tersimpan, jadi batal, ubah nama, tunda,
dan pecah item selalu tepat: buang jawaban yang terkait, lalu hitung lagi.

## 1. Model pilihan: Bradley–Terry–Davidson, Bayesian

Setiap item aktif punya nilai prioritas tersembunyi θ. Untuk pertanyaan (i, j) dengan
d = θᵢ − θⱼ:

```
P(i dipilih) = e^{d/2} / D    P(j dipilih) = e^{−d/2} / D    P(sama penting) = ν / D
D = e^{d/2} + e^{−d/2} + ν
```

Ini perluasan Davidson (1970) atas model Bradley–Terry, sehingga "sama penting" adalah
jawaban sah, bukan data yang dibuang. ν diperkirakan dari seberapa sering kamu menjawab
seri (untuk dua item setara, P(seri) = ν/(2+ν)), dibatasi 0,15–2.

Log-likelihood model ini cekung terhadap θ. Dengan prior Gaussian N(μ₀, 2²) puncak posterior
selalu tunggal; mesin mencarinya dengan metode Newton (plus line search), lalu memakai
pendekatan Laplace: kovarians Σ = H⁻¹, dengan H Hessian negatif. Hasilnya bukan hanya
urutan, tetapi juga ketidakpastian setiap item.

## 2. Bobot dari waktu jawab

Model drift–diffusion menunjukkan bahwa makin besar beda nilai dua pilihan, makin cepat
orang memutuskan. Jadi jawaban cepat membawa sedikit lebih banyak informasi:

```
w = 0,6 + 0,8 · sigmoid( ln(median_rt / rt) / 0,5 )      ∈ [0,6 ; 1,4]
```

Yang dipakai adalah kecepatan relatif terhadap median dirimu sendiri, bukan kecepatan
mutlak. Orang yang memang lambat tidak dirugikan.

## 3. Prior dari nilai yang kamu katakan

Jawaban "kenalan" seperti *penting vs mendesak* memberi bobot pada tag: pemenang +1,
yang kalah −0,5, dan dua kali lipat jika sudah kamu konfirmasi di checkpoint. Prior item =
0,35 × jumlah bobot tag-nya. Dorongannya lembut: jawaban nyata cepat mengalahkannya.

## 4. Memilih pertanyaan berikutnya (active learning)

Untuk setiap pasangan, d ~ N(m, s²) dari posterior. Informasi yang diharapkan dari satu
jawaban (pendekatan Fisher untuk model logistik):

```
IG(i, j) = ½ · ln(1 + s² · h(m)),    h = turunan kedua ln D
```

Skor pasangan = IG × relevansi × koreksi perilaku:

- **Relevansi:** 0,25 + max(P(i masuk k teratas), P(j masuk k teratas)) + 0,5/(1 + jarak ke batas k).
  Yang paling dikejar adalah isi dan urutan "fokus sekarang".
- **Cakupan:** item yang belum pernah muncul × 1,8.
- **Pengulangan:** pasangan yang sudah ditanya × 0,3ⁿ.
- **Variasi:** item dari pertanyaan sebelumnya × 0,55, supaya kartu yang sama tidak muncul
  terus (mengurangi kebosanan dan jawaban asal).
- **Bias posisi:** item yang lebih sering tampil di kiri dipindah ke kanan.

## 5. Ketidakpastian dan kapan berhenti

Mesin mengambil 400 sampel θ dari posterior (Cholesky, PRNG deterministik) dan menghitung:

- **P(masuk k teratas)** per item.
- **Yakin** = peluang himpunan k teratas sama dengan hasil sekarang.
- **Rentang peringkat 80%** per item.

Berhenti jika semua item sudah muncul, jumlah jawaban ≥ n − 1, dan Yakin ≥ 90%, atau jika
anggaran waktu habis. Pengguna selalu bisa minta 5 pertanyaan lagi.

## 6. Anggaran waktu

Waktu per pertanyaan = median 9 jawaban terakhir (awal: 7 detik) + 1 detik. Setiap 5
pertanyaan ada satu checkpoint (≈1,5 pertanyaan). Sebagai pembanding ditampilkan batas
teori informasi: urutan lengkap butuh log₂(n!) bit, satu jawaban tiga-arah paling banyak
log₂3 bit, dengan efisiensi praktis 55%.

## 7. Checkpoint setiap 5 jawaban

Urutan prioritas:

1. **Nilai bertentangan.** Regresi ridge skor item terhadap tag menghasilkan "pendorong
   yang terungkap". Jika tag yang kamu katakan lebih utama ternyata kalah lebih dari 0,3,
   mesin bertanya: pegang nilai awal, atau pilihanmu yang benar? Jawabanmu memperbarui prior.
2. **Siklus.** A > B > C > A pada jawaban tegas. Mata rantai terlemah ditanya ulang.
3. **Jawaban paling mengejutkan.** Jawaban dengan −ln P(jawaban | model) > 1 ditanya ulang
   dengan posisi ditukar. Jika berubah, dihitung sebagai "flip"; kedua jawaban tetap
   disimpan dan saling melemahkan.
4. **Konfirmasi.** Jika semuanya konsisten, kamu cukup mengonfirmasi k teratas.

## 8. Fokus, jeda, dan ganti proyek

`planner.rs` berisi aturan yang dapat dijelaskan:

- **Ritme:** Pomodoro 25/5, Pemanasan 15/5, Fokus dalam 50/10, 52/17, siklus 90/20, Flowtime
  (jeda = kerja ÷ 5).
- **Energi:** kurva sirkadian per kronotipe (pagi/malam, termasuk penurunan setelah makan
  siang) × 0,6 + energi yang kamu laporkan × 0,4. Energi rendah: blok pertama 15 menit
  dengan tugas "cepat" (tiny habits, progress principle). Energi tinggi: tugas "berat".
- **Pembagian waktu:** softmax atas skor prioritas, maksimal 60% untuk satu item.
- **Ganti proyek:** hanya di jeda dan setelah blok penuh (attention residue). Paling banyak
  `maxSame` blok berturut-turut, ditambah satu untuk tugas berat saat energi puncak.
- **Setelah blok** kamu memilih: Lagi enak / Biasa / Jenuh / Capek.
  - Lagi enak: lanjut (menjaga flow) sampai batas, lalu ganti.
  - Jenuh: ganti ke jenis kerja lain (berat ↔ ringan).
  - Capek: jeda panjang, lalu kembali dengan 15 menit. Setelah 4 jam fokus: selesai.
  - Jam ≥ 23.00 atau > 6 jam fokus: selesai.
- **Saran jeda:** air (didahulukan jika gelas hari ini di bawah target ±8 gelas antara
  07.00–21.00), aturan mata 20-20-20, peregangan, napas kotak, postur, jalan; jeda panjang:
  jalan, air, camilan, tanpa layar; setelah 21.30: meredupkan layar.

## 9. Nada dorongan

```
skor = 0,15 + 0,45·tantangan + 0,25·energi + 0,2·penghindaran − 0,35·rasio_gagal
gagal: skor −= 0,15 + 0,2·kritik_diri
```

Skor > 0,55 tegas, < 0,35 lembut, di antaranya seimbang. Energi rendah atau baru gagal
tidak pernah mendapat nada tegas. Ini mengikuti riset self-compassion (Neff; Breines & Chen
2012): kritik diri setelah gagal menurunkan motivasi untuk memperbaiki. 100 kutipan asli
(34 lembut, 33 seimbang, 33 tegas) diputar tanpa pengulangan.

## 10. Menggabungkan beberapa orang

Skor Borda ternormalisasi per orang, dirata-rata. Kesepakatan diukur dengan koefisien
konkordansi Kendall W pada item yang dinilai semua orang. Sebaran posisi > 0,3 ditandai
"pendapat terbelah".

## Batas yang jujur

- Model mengasumsikan preferensi kurang lebih stabil selama satu sesi.
- Bobot waktu jawab dan aturan jeda adalah heuristik berbasis riset, bukan nasihat medis.
- Dengan sedikit jawaban, "Yakin" akan rendah. Itu informasi, bukan kegagalan.
