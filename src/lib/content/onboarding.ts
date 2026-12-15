// "Kenali kamu": this-or-that questions in the spirit of a grill-me interview, but with
// taps instead of typing. Each answer either sets a profile field or records a stated
// value (winner tag over loser tag) that checkpoints later test against real choices.

import type { Profile } from '#lib/engine/types.ts';

export interface Choice {
	label: string;
	icon: string;
	apply: (p: Profile) => Partial<Profile> | null;
	/** For value questions: the tag this choice puts first. */
	value?: string;
}

export interface Question {
	id: string;
	prompt: string;
	why: string;
	a: Choice;
	b: Choice;
	kind: 'profile' | 'value';
}

export const QUESTIONS: Question[] = [
	{
		id: 'tone',
		kind: 'profile',
		prompt: 'Kalau aku mulai menunda, ingatkan aku dengan cara…',
		why: 'Menentukan nada kutipan dan dorongan.',
		a: { label: 'Lembut, pelan-pelan', icon: '🫶', apply: () => ({ challenge: 0.2 }) },
		b: { label: 'Tegas, langsung', icon: '🔥', apply: () => ({ challenge: 0.9 }) }
	},
	{
		id: 'energy',
		kind: 'profile',
		prompt: 'Sekarang aku merasa…',
		why: 'Energi rendah = mulai dari blok pendek dan tugas ringan.',
		a: { label: 'Capek, berat', icon: '🪫', apply: () => ({ energy: 0.2 }) },
		b: { label: 'Segar, siap', icon: '🔋', apply: () => ({ energy: 0.85 }) }
	},
	{
		id: 'chronotype',
		kind: 'profile',
		prompt: 'Otakku paling tajam di…',
		why: 'Tugas berat ditaruh di jam puncakmu.',
		a: { label: 'Pagi', icon: '🌅', apply: () => ({ chronotype: 'pagi' }) },
		b: { label: 'Malam', icon: '🌙', apply: () => ({ chronotype: 'malam' }) }
	},
	{
		id: 'critic',
		kind: 'profile',
		prompt: 'Kalau target meleset, aku biasanya…',
		why: 'Orang yang keras pada diri sendiri butuh nada lebih hangat setelah gagal.',
		a: { label: 'Menyalahkan diri', icon: '🌧️', apply: () => ({ selfCritic: 0.85 }) },
		b: { label: 'Lepas, mulai lagi', icon: '🌤️', apply: () => ({ selfCritic: 0.2 }) }
	},
	{
		id: 'rhythm',
		kind: 'profile',
		prompt: 'Aku lebih suka kerja…',
		why: 'Ritme awal fokus. Bisa diganti nanti.',
		a: {
			label: 'Sprint pendek',
			icon: '🏃',
			apply: (p) => ({ extra: { ...p.extra, rhythm: 'pomodoro' } })
		},
		b: {
			label: 'Tenggelam lama',
			icon: '🤿',
			apply: (p) => ({ extra: { ...p.extra, rhythm: 'deep50' } })
		}
	},
	{
		id: 'v-penting',
		kind: 'value',
		prompt: 'Kalau harus pilih satu, aku dahulukan yang…',
		why: 'Nanti dicek: apakah pilihanmu benar-benar begitu.',
		a: { label: 'Penting', icon: '⭐', apply: () => null, value: 'penting' },
		b: { label: 'Mendesak', icon: '⏰', apply: () => null, value: 'mendesak' }
	},
	{
		id: 'v-uang',
		kind: 'value',
		prompt: 'Bulan ini yang lebih aku jaga…',
		why: 'Nanti dicek dengan pilihanmu.',
		a: { label: 'Kesehatan', icon: '💚', apply: () => null, value: 'kesehatan' },
		b: { label: 'Uang', icon: '💰', apply: () => null, value: 'uang' }
	},
	{
		id: 'v-keluarga',
		kind: 'value',
		prompt: 'Kalau waktu sempit, aku pilih…',
		why: 'Nanti dicek dengan pilihanmu.',
		a: { label: 'Keluarga', icon: '🏠', apply: () => null, value: 'keluarga' },
		b: { label: 'Kerja', icon: '💼', apply: () => null, value: 'kerja' }
	},
	{
		id: 'v-belajar',
		kind: 'value',
		prompt: 'Aku lebih butuh…',
		why: 'Nanti dicek dengan pilihanmu.',
		a: { label: 'Belajar hal baru', icon: '📚', apply: () => null, value: 'belajar' },
		b: { label: 'Hasil cepat', icon: '⚡', apply: () => null, value: 'cepat' }
	}
];

export const DEFAULT_PROFILE: Profile = {
	chronotype: '',
	energy: 0.5,
	challenge: 0.5,
	selfCritic: 0.5,
	extra: {}
};
