// Break suggestions referenced by key from the engine. Short, concrete, doable in the break.
// General wellbeing tips, not medical advice.

export interface Suggestion {
	icon: string;
	title: string;
	text: string;
}

export const SUGGESTIONS: Record<string, Suggestion> = {
	air: {
		icon: '💧',
		title: 'Minum air putih',
		text: 'Segelas air sekarang. Haus ringan saja sudah bisa menurunkan fokus. Tekan “+1 gelas” sesudahnya.'
	},
	mata: {
		icon: '👀',
		title: 'Istirahatkan mata (20-20-20)',
		text: 'Lihat benda sejauh ±6 meter selama 20 detik. Kedipkan mata pelan beberapa kali.'
	},
	regang: {
		icon: '🙆',
		title: 'Peregangan',
		text: 'Putar bahu 5 kali, regangkan leher kiri-kanan, lalu raih langit-langit dengan kedua tangan.'
	},
	napas: {
		icon: '🌬️',
		title: 'Napas kotak',
		text: 'Tarik napas 4 hitungan, tahan 4, buang 4, tahan 4. Ulangi 4 kali.'
	},
	postur: {
		icon: '🪑',
		title: 'Cek postur',
		text: 'Kaki menapak, punggung bersandar, layar sejajar mata. Lepaskan ketegangan di rahang.'
	},
	jalan: {
		icon: '🚶',
		title: 'Jalan sebentar',
		text: 'Berdiri dan berjalan 2–5 menit. Kalau bisa, cari cahaya matahari.'
	},
	camilan: {
		icon: '🍎',
		title: 'Camilan ringan',
		text: 'Buah, kacang, atau yogurt. Hindari gula tinggi supaya energi tidak anjlok setelahnya.'
	},
	tanpa_layar: {
		icon: '📵',
		title: 'Jauhi layar',
		text: 'Jeda panjang paling segar tanpa HP. Lihat ke luar jendela atau pejamkan mata.'
	},
	redup: {
		icon: '🌙',
		title: 'Mulai meredup',
		text: 'Sudah malam: kecilkan cahaya layar dan siapkan tidur. Tidur cukup adalah strategi kerja.'
	}
};

export function suggestion(key: string): Suggestion {
	return SUGGESTIONS[key] ?? { icon: '✨', title: key, text: '' };
}
