// Gamification: XP, levels and badges. No loss-based pressure: streaks are not punished,
// and nothing is taken away for a missed day (self-compassion over guilt).

import { app, dayLog, save } from './app.svelte.ts';
import { t } from '#lib/i18n/i18n.svelte.ts';

export const XP = {
	addItem: 3,
	duel: 10,
	checkpoint: 20,
	focus: 50,
	breakTaken: 10,
	water: 5,
	finishRanking: 40
} as const;

export interface Badge {
	key: string;
	icon: string;
	title: string;
	text: string;
}

export const BADGES: Badge[] = [
	{ key: 'pertama', icon: '🌱', title: 'Langkah pertama', text: 'Menjawab pertanyaan pertama.' },
	{ key: 'jujur', icon: '🪞', title: 'Jujur pada diri', text: 'Konsistensi ≥ 90% setelah 10 jawaban.' },
	{ key: 'pelurus', icon: '🔁', title: 'Pelurus siklus', text: 'Meluruskan pilihan yang berputar.' },
	{ key: 'nilai', icon: '🧭', title: 'Tahu arah', text: 'Menjawab cek nilai di checkpoint.' },
	{ key: 'tuntas', icon: '🏁', title: 'Urutan tuntas', text: 'Menyelesaikan satu sesi urut prioritas.' },
	{ key: 'fokus1', icon: '🎯', title: 'Blok pertama', text: 'Menyelesaikan satu blok fokus.' },
	{ key: 'fokus4', icon: '🔥', title: 'Empat blok', text: 'Empat blok fokus dalam sehari.' },
	{ key: 'hidrasi', icon: '💧', title: 'Terhidrasi', text: 'Delapan gelas air dalam sehari.' },
	{ key: 'jeda', icon: '🌿', title: 'Tahu kapan berhenti', text: 'Mengambil jeda panjang saat disarankan.' }
];

export function level(xp: number): { level: number; into: number; need: number } {
	const lv = Math.floor(Math.sqrt(xp / 60)) + 1;
	const base = 60 * (lv - 1) ** 2;
	const next = 60 * lv ** 2;
	return { level: lv, into: xp - base, need: next - base };
}

let toast: ((msg: string) => void) | null = null;
export function onToast(fn: ((msg: string) => void) | null) {
	toast = fn;
}

function addXP(amount: number) {
	const before = level(app.xp).level;
	app.xp += amount;
	if (typeof window !== 'undefined') {
		window.dispatchEvent(new CustomEvent('tot:xp', {
			detail: { amount, promoted: level(app.xp).level > before }
		}));
	}
}

function unlock(key: string) {
	if (app.badges.includes(key)) return false;
	app.badges.push(key);
	const b = BADGES.find((x) => x.key === key);
	if (b) toast?.(`${b.icon} ${t('Lencana baru')}: ${t(b.title)}`);
	return true;
}

// The answer already changed the session. Persist it together with any
// rewards, including when a replay after undo earns no further XP.
export function saveAnswer(amount: number, badges: string[]) {
	if (amount > 0) addXP(amount);
	for (const key of badges) unlock(key);
	save();
}

export function gain(amount: number) {
	addXP(amount);
	save();
}

export function award(key: string) {
	if (unlock(key)) save();
}

export function addWater() {
	const d = dayLog();
	d.water += 1;
	if (d.water <= 8) gain(XP.water);
	else save();
	if (d.water >= 8) award('hidrasi');
}
