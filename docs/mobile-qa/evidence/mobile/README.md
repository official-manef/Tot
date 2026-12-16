# Tot · QA mobile dan PWA

16 Desember 2026 · revisi [`42ed4f34`](https://github.com/official-manef/Tot/commit/42ed4f3431e81f54a271f0992068d5f75e35d2c2) · 60 tangkapan layar.

Uji tamu di tot.manef.dev memakai tugas contoh. Chromium mencakup lebar 320, 375, 390, 768, 844, dan 1280 px. WebKit dijalankan dengan mode sentuh pada 390 px. Tinggi jendela diperkecil untuk mensimulasikan ruang keyboard. Perilaku keyboard dan pemasangan PWA pada iPhone fisik masih perlu dikonfirmasi.

Tahan Menu, lalu geser ke atas untuk berpindah halaman, ke kiri untuk membuka Lainnya, atau ke kanan maupun bawah untuk melihat progres. Semua panel juga dapat dibuka dengan ketukan. Tarik pegangan panel ke bawah untuk menutupnya.

Pengulangan disimpan sebagai atribut tugas. Belum ada sinkronisasi email, kalender, atau pengingat otomatis. Tombol salin menyalin instruksi umum untuk AI. Periksa jawaban sebelum mengimpor.

## Hasil pemeriksaan

- Seluruh 60 tangkapan memiliki lebar dan tinggi dokumen yang sama dengan viewport. Area konten tetap dapat digulir jika layar pendek, termasuk saat membuka hasil, mengatur fokus, dan beristirahat.
- Pada 320 × 568, tombol utama pengaturan waktu, hasil, pengaturan fokus dan timer berada di atas menu bawah.
- Saat diketuk di WebKit, teks pada input tugas, interval, catatan dan impor berukuran 16 px dengan skala 1×. Pembesaran manual tetap tersedia.
- Uji 60 tugas memakai satu judul tanpa spasi sepanjang 120 karakter. Tugas terakhir dapat dibuka dan panel dapat ditutup dengan tarikan ke bawah.
- Uji PWA memakai konteks tamu dengan jaringan dimatikan setelah pemasangan service worker. Muat ulang, penambahan tugas, dan perbandingan berhasil. Data sesi dalam cache tamu bernilai null. Cache uji di luar milik aplikasi tetap tersedia.
- Tes tidak memakai akun pribadi. Login, sinkronisasi lintas perangkat dan layanan pihak ketiga tidak diuji.

## Daftar tugas dan rutinitas

| A | B | C |
| --- | --- | --- |
| [![landing](landing.webp)](landing.webp)<br>landing | [![start](start.webp)](start.webp)<br>start | [![list](list.webp)](list.webp)<br>list |
| [![routine](routine.webp)](routine.webp)<br>routine | [![edit](edit.webp)](edit.webp)<br>edit | [![bulk](bulk.webp)](bulk.webp)<br>bulk |
| [![options](options.webp)](options.webp)<br>options | [![settings](settings.webp)](settings.webp)<br>settings |  |

## Saat keyboard mengambil ruang

| A | B | C |
| --- | --- | --- |
| [![keyboard](keyboard.webp)](keyboard.webp)<br>keyboard | [![editkeyboard](editkeyboard.webp)](editkeyboard.webp)<br>editkeyboard | [![wk-keyboard](wk-keyboard.webp)](wk-keyboard.webp)<br>wk-keyboard |
| [![wk-notes](wk-notes.webp)](wk-notes.webp)<br>wk-notes |  |  |

## Navigasi jempol

| A | B | C |
| --- | --- | --- |
| [![up](up.webp)](up.webp)<br>up | [![left](left.webp)](left.webp)<br>left | [![right](right.webp)](right.webp)<br>right |
| [![down](down.webp)](down.webp)<br>down | [![englishmenu](englishmenu.webp)](englishmenu.webp)<br>englishmenu |  |

## Layar kecil dan rotasi

| A | B | C |
| --- | --- | --- |
| [![compact-home](compact-home.webp)](compact-home.webp)<br>compact-home | [![compact](compact.webp)](compact.webp)<br>compact | [![compact-edit](compact-edit.webp)](compact-edit.webp)<br>compact-edit |
| [![compact-budget](compact-budget.webp)](compact-budget.webp)<br>compact-budget | [![estimate](estimate.webp)](estimate.webp)<br>estimate | [![compact-duel](compact-duel.webp)](compact-duel.webp)<br>compact-duel |
| [![compact-results](compact-results.webp)](compact-results.webp)<br>compact-results | [![compact-focus](compact-focus.webp)](compact-focus.webp)<br>compact-focus | [![compact-timer](compact-timer.webp)](compact-timer.webp)<br>compact-timer |
| [![onboarding](onboarding.webp)](onboarding.webp)<br>onboarding | [![landscape](landscape.webp)](landscape.webp)<br>landscape |  |

## Batas 60 tugas dan data tidak valid

| A | B | C |
| --- | --- | --- |
| [![invalid](invalid.webp)](invalid.webp)<br>invalid | [![sixty-options](sixty-options.webp)](sixty-options.webp)<br>sixty-options | [![sixty](sixty.webp)](sixty.webp)<br>sixty |
| [![bottom](bottom.webp)](bottom.webp)<br>bottom |  |  |

## Dari memilih sampai jeda

| A | B | C |
| --- | --- | --- |
| [![budget](budget.webp)](budget.webp)<br>budget | [![pair](pair.webp)](pair.webp)<br>pair | [![duel](duel.webp)](duel.webp)<br>duel |
| [![live](live.webp)](live.webp)<br>live | [![answered](answered.webp)](answered.webp)<br>answered | [![results](results.webp)](results.webp)<br>results |
| [![ranking](ranking.webp)](ranking.webp)<br>ranking | [![focus](focus.webp)](focus.webp)<br>focus | [![schedule](schedule.webp)](schedule.webp)<br>schedule |
| [![timer](timer.webp)](timer.webp)<br>timer | [![feeling](feeling.webp)](feeling.webp)<br>feeling | [![rest](rest.webp)](rest.webp)<br>rest |

## PWA tamu

| A | B | C |
| --- | --- | --- |
| [![offline](offline.webp)](offline.webp)<br>offline | [![offline-duel](offline-duel.webp)](offline-duel.webp)<br>offline-duel |  |

## WebKit dengan sentuhan

| A | B | C |
| --- | --- | --- |
| [![wk-start](wk-start.webp)](wk-start.webp)<br>wk-start | [![wk-list](wk-list.webp)](wk-list.webp)<br>wk-list | [![wk-detail](wk-detail.webp)](wk-detail.webp)<br>wk-detail |
| [![wk-import](wk-import.webp)](wk-import.webp)<br>wk-import | [![wk-menu](wk-menu.webp)](wk-menu.webp)<br>wk-menu | [![wk-duel](wk-duel.webp)](wk-duel.webp)<br>wk-duel |

## Tablet dan desktop

| A | B | C |
| --- | --- | --- |
| [![tablet](tablet.webp)](tablet.webp)<br>tablet | [![desktop](desktop.webp)](desktop.webp)<br>desktop |  |

## Tampilan lainnya

| A | B | C |
| --- | --- | --- |
| [![english](english.webp)](english.webp)<br>english | [![english320](english320.webp)](english320.webp)<br>english320 | [![info](info.webp)](info.webp)<br>info |
| [![list320](list320.webp)](list320.webp)<br>list320 | [![small](small.webp)](small.webp)<br>small | [![two](two.webp)](two.webp)<br>two |
