# Tot · Audit mobile 16 Desember 2026

**Hasil** — cacat tata letak kartu terkonfirmasi di produksi, diperbaiki lewat [PR #3](https://github.com/official-manef/Tot/pull/3), dan diuji ulang di [aplikasi](https://tot.manef.dev/app?start=list). Bukti memakai data contoh, tanpa akun pengguna.

| 375 px sebelum | 375 px sesudah |
|---|---|
| ![Sebelum](evidence/before/375-06-filled.webp) | ![Sesudah](evidence/after/375-06-filled.webp) |

## Temuan menurut dampak

| Dampak | Cara memicu dan akibat | Perbaikan dan bukti |
|---|---|---|
| Tinggi | Daftar → Pakai contoh. Label tugas dan tag saling mendesak sampai teks vertikal. Lebar halaman tetap 375 px sehingga uji overflow lama gagal mendeteksi ini. | Pisahkan judul, tombol hapus dan baris tag. Tinggi kartu pertama turun dari 353 menjadi 87 px. Uji semua lebar di bawah. |
| Tinggi | Lanjut menutupi sebagian daftar, tombol mulai fokus menimpa jadwal saat pengguna menggulir. | Tombol mengikuti alur halaman. Cek [daftar lengkap](evidence/after/375-07-all-items.webp) dan [jadwal](evidence/after/375-16-plan.webp). |
| Tinggi | Dua tugas → Perlu diperjelas → Tunda dulu. Kurang dari dua tugas bisa ditampilkan sebagai akhir duel tanpa satu pun jawaban. | Kembali ke [daftar](evidence/after/375-25-deferred.webp), 6 XP dari dua tugas tetap 6. |
| Tinggi | Tugas bisa dihapus saat timer aktif. | [Tombol hapus terkunci](evidence/after/375-28-protected.webp). Muat ulang mempertahankan tugas dan timer. |
| Sedang | Awalan angka pada teks tempel hilang. JSON yang salah dapat dikosongkan atau terbaca sebagai tugas. | Uji [tahun 2026](evidence/after/375-22-leading-number.webp) dan [JSON salah](evidence/after/375-23-invalid.webp). Teks gagal impor tetap bisa diperbaiki. |
| Sedang | Nomor urut #1 pecah menjadi dua baris. Opsi waktu membentuk baris terakhir yang sempit. | [Peringkat](evidence/after/375-15-ranking.webp) dan [pilihan waktu](evidence/after/375-09-time.webp). |

## Ukuran judul tugas pertama

Ukuran tombol teks “Selesaikan proposal klien” dalam piksel CSS, dibulatkan. Lebar dokumen sama dengan viewport pada seluruh sampel. Saat 320 px, kartu kedua juga diperiksa karena kartu pertama kebetulan sudah memindahkan tag ke baris baru.

| Layar | Sebelum | Sesudah |
|---:|---:|---:|
| 320 | 270 × 44 | 218 × 44 |
| 360 | 55 × 120 | 258 × 44 |
| 375 | 26 × 336 | 273 × 44 |
| 390 | 41 × 192 | 288 × 44 |
| 430 | 81 × 96 | 328 × 44 |
| 768 | 350 × 44 | 597 × 44 |
| 1280 | 350 × 44 | 597 × 44 |

## Batas dan catatan QA

Chromium otomatis, sesi tamu baru, locale Indonesia, service worker dinonaktifkan. Alur utama dan kasus tambahan berjalan di 375 px. Daftar diuji pada tujuh lebar dan hasil pada empat lebar. Timer diakhiri lebih awal untuk memeriksa pertanyaan dan jeda. Tidak ada error konsol atau pageerror selama dua skenario produksi sesudah rilis.

Masih perlu diuji di Safari iOS, keyboard perangkat fisik, cache PWA lama, dan akun terhubung. Login, sinkronisasi, serta AI memerlukan sesi tersendiri. Beberapa tautan halaman publik terukur kurang dari 32 px pada salah satu sisi. Perlu evaluasi jarak sentuh. Pada layar pendek, pengguna masih perlu menggulir sebelum melihat seluruh daftar. Pengujian ini tidak menilai retensi.

**Dua catatan visual tersisa.** Pada alur cepat dua lencana dapat muncul bertumpuk di atas rincian hasil sementara. Lihat [hasil satu duel](evidence/after/375-27-quick-result.webp). Di screenshot satu halaman penuh setelah scroll, header sticky bisa tertangkap di tengah gambar. Perlu cek pada perangkat saat keyboard terbuka sebelum menyimpulkan panel edit sepenuhnya aman.

## Reproduksi

Gunakan Node.js, pasang Playwright lalu jalankan `npx playwright install chromium`. Jalankan `node check.mjs captures` dan `node edge.mjs captures` dari folder ini. Skrip memakai profil tamu dan hanya mengisi data contoh. Versi portabel menggunakan Chromium bawaan Playwright. Angka dan teks rekomendasi bisa berubah mengikuti waktu jawab. Untuk pembandingan ukuran lihat juga [log pengukuran](measurements.txt).

## Galeri

Pilih tautan untuk melihat screenshot penuh. Perbedaan isi duel dan jam bisa terjadi karena waktu respons dan waktu pengujian.

| Layar | Tahap | Sebelum | Sesudah |
|---:|---|---|---|
| 375 | 01-home | [Buka](evidence/before/375-01-home.webp) | [Buka](evidence/after/375-01-home.webp) |
| 375 | 02-empty | [Buka](evidence/before/375-02-empty.webp) | [Buka](evidence/after/375-02-empty.webp) |
| 375 | 03-settings | [Buka](evidence/before/375-03-settings.webp) | [Buka](evidence/after/375-03-settings.webp) |
| 375 | 04-intro | [Buka](evidence/before/375-04-intro.webp) | [Buka](evidence/after/375-04-intro.webp) |
| 375 | 05-import | [Buka](evidence/before/375-05-import.webp) | [Buka](evidence/after/375-05-import.webp) |
| 1280 | 06-filled | [Buka](evidence/before/1280-06-filled.webp) | [Buka](evidence/after/1280-06-filled.webp) |
| 320 | 06-filled | [Buka](evidence/before/320-06-filled.webp) | [Buka](evidence/after/320-06-filled.webp) |
| 360 | 06-filled | [Buka](evidence/before/360-06-filled.webp) | [Buka](evidence/after/360-06-filled.webp) |
| 375 | 06-filled | [Buka](evidence/before/375-06-filled.webp) | [Buka](evidence/after/375-06-filled.webp) |
| 390 | 06-filled | [Buka](evidence/before/390-06-filled.webp) | [Buka](evidence/after/390-06-filled.webp) |
| 430 | 06-filled | [Buka](evidence/before/430-06-filled.webp) | [Buka](evidence/after/430-06-filled.webp) |
| 768 | 06-filled | [Buka](evidence/before/768-06-filled.webp) | [Buka](evidence/after/768-06-filled.webp) |
| 375 | 07-all-items | [Buka](evidence/before/375-07-all-items.webp) | [Buka](evidence/after/375-07-all-items.webp) |
| 375 | 08-tags | [Buka](evidence/before/375-08-tags.webp) | [Buka](evidence/after/375-08-tags.webp) |
| 375 | 09-time | [Buka](evidence/before/375-09-time.webp) | [Buka](evidence/after/375-09-time.webp) |
| 375 | 10-pair | [Buka](evidence/before/375-10-pair.webp) | [Buka](evidence/after/375-10-pair.webp) |
| 375 | 11-clarify | [Buka](evidence/before/375-11-clarify.webp) | [Buka](evidence/after/375-11-clarify.webp) |
| 375 | 12-reward | [Buka](evidence/before/375-12-reward.webp) | [Buka](evidence/after/375-12-reward.webp) |
| 375 | 13-checkpoint | [Buka](evidence/before/375-13-checkpoint.webp) | [Buka](evidence/after/375-13-checkpoint.webp) |
| 375 | 14-results | [Buka](evidence/before/375-14-results.webp) | [Buka](evidence/after/375-14-results.webp) |
| 1280 | 15-ranking | [Buka](evidence/before/1280-15-ranking.webp) | [Buka](evidence/after/1280-15-ranking.webp) |
| 320 | 15-ranking | [Buka](evidence/before/320-15-ranking.webp) | [Buka](evidence/after/320-15-ranking.webp) |
| 375 | 15-ranking | [Buka](evidence/before/375-15-ranking.webp) | [Buka](evidence/after/375-15-ranking.webp) |
| 390 | 15-ranking | [Buka](evidence/before/390-15-ranking.webp) | [Buka](evidence/after/390-15-ranking.webp) |
| 375 | 16-plan | [Buka](evidence/before/375-16-plan.webp) | [Buka](evidence/after/375-16-plan.webp) |
| 375 | 17-timer | [Buka](evidence/before/375-17-timer.webp) | [Buka](evidence/after/375-17-timer.webp) |
| 375 | 18-feel | [Buka](evidence/before/375-18-feel.webp) | [Buka](evidence/after/375-18-feel.webp) |
| 375 | 19-break | [Buka](evidence/before/375-19-break.webp) | [Buka](evidence/after/375-19-break.webp) |
| 375 | 20-math | [Buka](evidence/before/375-20-math.webp) | [Buka](evidence/after/375-20-math.webp) |
| 375 | 21-en | [Buka](evidence/before/375-21-en.webp) | [Buka](evidence/after/375-21-en.webp) |
| 375 | 22-leading-number | — | [Buka](evidence/after/375-22-leading-number.webp) |
| 375 | 23-invalid | — | [Buka](evidence/after/375-23-invalid.webp) |
| 375 | 24-quick | — | [Buka](evidence/after/375-24-quick.webp) |
| 375 | 25-deferred | — | [Buka](evidence/after/375-25-deferred.webp) |
| 375 | 26-review | — | [Buka](evidence/after/375-26-review.webp) |
| 375 | 27-quick-result | — | [Buka](evidence/after/375-27-quick-result.webp) |
| 375 | 28-protected | — | [Buka](evidence/after/375-28-protected.webp) |
| 320 | 29-long | — | [Buka](evidence/after/320-29-long.webp) |
