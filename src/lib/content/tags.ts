// Fixed tag vocabulary. Tags are chosen with taps, never typed. The engine uses them to
// explain choices (revealed drivers) and to compare choices with stated values.

import { t } from '#lib/i18n/i18n.svelte.ts';

export interface TagDef {
	key: string;
	label: string;
	icon: string;
	hint: string;
}

export const TAGS: TagDef[] = [
	{ key: 'penting', label: 'Penting', icon: '⭐', hint: 'Berdampak besar jangka panjang' },
	{ key: 'mendesak', label: 'Mendesak', icon: '⏰', hint: 'Ada tenggat dekat' },
	{ key: 'uang', label: 'Uang', icon: '💰', hint: 'Menghasilkan atau menyelamatkan uang' },
	{ key: 'kesehatan', label: 'Kesehatan', icon: '💚', hint: 'Tubuh, pikiran, tidur' },
	{ key: 'keluarga', label: 'Keluarga', icon: '🏠', hint: 'Orang terdekat' },
	{ key: 'kerja', label: 'Kerja/karier', icon: '💼', hint: 'Pekerjaan dan klien' },
	{ key: 'belajar', label: 'Belajar', icon: '📚', hint: 'Skill dan wawasan baru' },
	{ key: 'spiritual', label: 'Ibadah', icon: '🤲', hint: 'Spiritual dan makna' },
	{ key: 'menunggu', label: 'Ada yang menunggu', icon: '👥', hint: 'Orang lain bergantung padanya' },
	{ key: 'cepat', label: 'Cepat selesai', icon: '⚡', hint: 'Kurang dari 30 menit' },
	{ key: 'berat', label: 'Butuh fokus dalam', icon: '🧠', hint: 'Tugas berat, perlu pemanasan' },
	{ key: 'senang', label: 'Menyenangkan', icon: '🎈', hint: 'Kamu menikmatinya' }
];

export const TAG_BY_KEY = new Map(TAGS.map((t) => [t.key, t]));

export function tagLabel(key: string): string {
	const tag = TAG_BY_KEY.get(key);
	return tag ? `${tag.icon} ${t(tag.label)}` : key;
}
