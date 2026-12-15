// 100 original motivational lines, grouped by tone. The engine's `tone` op picks the tone
// from the user's profile and recent behaviour; `pickQuote` rotates without repeats.
// Ideas draw on self-compassion (Neff), habit design (Fogg, Clear), deep work, and
// acceptance; the wording is written for this app, not quoted from those books.

export type Tone = 'lembut' | 'seimbang' | 'tegas';

export const QUOTES: Record<Tone, string[]> = {
	lembut: [
		'Pelan bukan berarti mundur. Satu langkah kecil hari ini tetap langkah.',
		'Kamu tidak harus menyelesaikan semuanya. Cukup yang berikutnya.',
		'Istirahat bukan hadiah setelah kerja keras. Istirahat bagian dari kerja itu sendiri.',
		'Bicaralah pada dirimu seperti kamu bicara pada sahabat yang sedang lelah.',
		'Gagal tadi tidak menghapus usahamu. Itu hanya data untuk percobaan berikutnya.',
		'Hari yang berat tetap boleh punya satu kemenangan kecil.',
		'Tarik napas. Kamu sudah sampai sejauh ini dengan bertahan.',
		'Tidak apa-apa mulai dari lima menit. Lima menit lebih dari nol.',
		'Kamu bukan daftar tugasmu. Kamu orang yang sedang belajar mengatur hidupnya.',
		'Semua orang pernah tertinggal. Yang membedakan adalah kembali lagi.',
		'Perasaan malas itu tamu. Sapa dia, lalu kerjakan hal kecil sambil ia duduk.',
		'Kamu boleh lelah dan tetap berharga.',
		'Satu tugas selesai dengan tenang lebih baik dari tiga tugas setengah jalan.',
		'Kalau hari ini cuma bisa sedikit, sedikit itu sudah cukup untuk hari ini.',
		'Jangan bandingkan bab satu hidupmu dengan bab dua puluh orang lain.',
		'Kesalahan kemarin sudah selesai tugasnya: mengajarimu. Sekarang lepaskan.',
		'Minum air, luruskan punggung, lalu coba lagi. Tubuhmu ikut bekerja.',
		'Kebaikan pada diri sendiri membuatmu lebih mudah bangkit, bukan lebih malas.',
		'Kamu tidak terlambat. Kamu sedang berada di waktumu sendiri.',
		'Fokus pada yang bisa kamu sentuh hari ini.',
		'Hal besar dibangun dari hari-hari biasa yang tidak menyerah.',
		'Biarkan yang belum selesai menunggu. Ia tidak akan lari.',
		'Mulai lagi itu bukan tanda lemah. Itu keterampilan.',
		'Kamu sudah memilih prioritasmu. Itu keputusan yang berani.',
		'Rasa takut boleh ikut, asal tidak memegang kemudi.',
		'Sebentar lagi jeda. Bertahanlah dengan lembut sampai di sana.',
		'Tubuh yang cukup tidur adalah alat kerja terbaikmu.',
		'Yang penting bukan sempurna, tapi kamu tetap hadir.',
		'Kalau kepala penuh, tulis satu kalimat, lalu kerjakan kalimat itu.',
		'Kamu boleh minta bantuan. Itu bukan kekalahan.',
		'Hari ini cukup jadi dirimu yang sedikit lebih baik dari kemarin.',
		'Langkahmu kecil, tapi arahnya benar.',
		'Apa pun hasil blok tadi, kamu sudah mencoba. Hargai itu.',
		'Perlahan juga sampai, asal tidak berhenti terlalu lama.'
	],
	seimbang: [
		'Prioritas yang jelas membuat “tidak” terasa ringan.',
		'Kerjakan yang paling penting selagi energimu paling segar.',
		'Satu blok fokus penuh lebih berharga dari tiga jam setengah hadir.',
		'Kebiasaan kecil yang diulang mengalahkan niat besar yang jarang dijalankan.',
		'Mulai sebelum merasa siap. Rasa siap biasanya datang di tengah jalan.',
		'Tutup tab yang tidak perlu. Perhatianmu terbatas, belanjakan dengan bijak.',
		'Selesaikan, lalu sempurnakan. Draf jelek bisa diperbaiki, halaman kosong tidak.',
		'Tulis langkah berikutnya sebelum jeda supaya kembali terasa mudah.',
		'Jadwalkan yang penting sebelum yang mendesak mengisinya.',
		'Pilihanmu hari ini adalah suara untuk orang yang ingin kamu jadi.',
		'Tidak semua hal penting. Itulah kenapa kamu memilih.',
		'Momentum lahir dari menyelesaikan, bukan dari merencanakan.',
		'Jeda yang disengaja lebih baik dari distraksi yang tidak disadari.',
		'Lakukan yang sulit lebih dulu, atau yang kecil dulu kalau energi sedang rendah.',
		'Kemajuan kecil yang terlihat membuat semangat bertahan.',
		'Kerjakan satu hal sampai titik yang jelas, baru pindah.',
		'Waktu terbatas memaksa kita jujur tentang apa yang benar-benar penting.',
		'Disiplin adalah mengingat apa yang paling kamu inginkan.',
		'Kalau bingung harus mulai dari mana, mulai dari yang paling atas.',
		'Rencana yang baik memberi ruang untuk istirahat.',
		'Lebih baik selesai baik daripada sempurna dan tidak pernah selesai.',
		'Fokus adalah berkata ya pada satu hal dan menunda yang lain dengan sadar.',
		'Energi dikelola, bukan cuma waktu.',
		'Satu keputusan jelas menghemat sepuluh keraguan.',
		'Hari produktif dibentuk oleh pagi yang tidak terburu-buru.',
		'Kamu tidak butuh motivasi besar. Kamu butuh langkah pertama yang kecil.',
		'Hormati jeda. Otak menyusun ulang saat kamu berhenti sejenak.',
		'Tugas yang ditunda tumbuh lebih besar di kepala daripada di kenyataan.',
		'Kecepatan datang dari kebiasaan, bukan dari terburu-buru.',
		'Ukur kemajuan dengan apa yang selesai, bukan dengan seberapa sibuk.',
		'Setiap blok fokus adalah investasi kecil yang berbunga.',
		'Tanyakan: apa satu hal yang membuat sisanya lebih mudah?',
		'Pekerjaan hebat jarang terasa hebat saat dikerjakan.'
	],
	tegas: [
		'Kamu sudah tahu yang penting. Sekarang kerjakan.',
		'Menunggu mood itu kemewahan. Tenggat tidak menunggu mood.',
		'Berhenti merencanakan ulang. Rencananya sudah cukup bagus.',
		'Scroll satu menit lagi adalah kebohongan yang sudah kamu kenal.',
		'Kalau ini benar penting, kenapa masih nomor dua setelah notifikasi?',
		'Rasa tidak nyaman ini harga kemajuanmu. Bayar sekarang.',
		'Kamu tidak kekurangan waktu. Kamu kekurangan keputusan.',
		'Mulai sekarang, bukan setelah kopi berikutnya.',
		'Dua puluh lima menit. Kamu pernah melewati yang lebih berat.',
		'Tugas ini tidak akan menjadi lebih ringan dengan ditunda.',
		'Hasil tidak peduli seberapa sibuk kamu terlihat.',
		'Yang kamu hindari biasanya yang paling kamu butuhkan.',
		'Selesaikan blok ini. Alasannya bisa dipikirkan saat jeda.',
		'Kamu memilih prioritas ini sendiri. Tepati janjimu pada dirimu.',
		'Satu jam fokus lebih berarti dari satu hari bilang “nanti”.',
		'Jangan negosiasi dengan rasa malas. Dia selalu menang debat.',
		'Tutup semua yang lain. Sisakan satu.',
		'Kamu lebih kuat dari godaan lima menit ini.',
		'Orang yang kamu kagumi juga malas. Mereka tetap mulai.',
		'Kalau tidak sekarang, kapan tepatnya? Tulis jamnya, atau mulai sekarang.',
		'Berhenti menunggu izin. Ini hidupmu, ini daftarmu.',
		'Target tanpa jam mulai hanyalah harapan.',
		'Hari ini menentukan apakah rencana minggu ini nyata.',
		'Kerjakan sampai timer berbunyi. Tidak lebih, tidak kurang.',
		'Kamu bisa capek nanti. Sekarang selesaikan bagian ini.',
		'Prioritas nomor satu tidak boleh kalah oleh urusan nomor sembilan.',
		'Jangan biarkan hal remeh mencuri jam terbaikmu.',
		'Kamu janji fokus. Buktikan dalam blok ini.',
		'Ketidakpastian hilang dengan bertindak, bukan dengan berpikir lebih lama.',
		'Masa depanmu dibangun dari menit yang sedang kamu pakai.',
		'Sedikit tidak nyaman sekarang, banyak lega nanti.',
		'Kalau terasa berat, berarti kamu sedang tumbuh. Lanjutkan.',
		'Cukup alasan. Waktunya bukti.'
	]
};

const used = new Map<Tone, number[]>();

/** Rotates through a tone's quotes without repeating until all were shown. */
export function pickQuote(tone: Tone, seed = Math.random()): string {
	const list = QUOTES[tone];
	let pool = used.get(tone) ?? [];
	if (pool.length === 0) pool = list.map((_, i) => i);
	const k = Math.floor(seed * pool.length) % pool.length;
	const [idx] = pool.splice(k, 1);
	used.set(tone, pool);
	return list[idx];
}

export const QUOTE_COUNT = QUOTES.lembut.length + QUOTES.seimbang.length + QUOTES.tegas.length;
