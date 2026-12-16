// App state with Svelte 5 runes. Everything except AI keys is saved in this browser's
// localStorage (local-first; nothing leaves the device unless the user exports it).

import type { Decision, Item, Profile, ValueChoice } from '#lib/engine/types.ts';
import { DEFAULT_PROFILE } from '#lib/content/onboarding.ts';

export type Stage = 'mulai' | 'kenal' | 'daftar' | 'waktu' | 'duel' | 'hasil' | 'fokus';

export interface DayLog {
	cycles: number;
	minutes: number;
	skipped: number;
	water: number;
}

export interface FocusRun {
	itemId: string;
	phase: 'focus' | 'break' | 'ask';
	startedAt: number;
	endsAt: number;
	minutes: number;
	cyclesOnItem: number;
	breakKind?: 'break' | 'long_break';
	suggestions?: string[];
	reason?: string;
	action?: string;
	nextItem?: string | null;
	nextFocusMinutes?: number;
	lastState?: string;
}

export interface Saved {
	version: 2;
	stage: Stage;
	profile: Profile;
	values: ValueChoice[];
	onboardingIndex: number;
	items: Item[];
	decisions: Decision[];
	checkpointsDone: number;
	askedValues: string[];
	extra: number;
	rewardedAnswers?: number;
	rankingRewarded?: boolean;
	topK: number;
	budgetS: number;
	deferrals: number;
	xp: number;
	badges: string[];
	days: Record<string, DayLog>;
	rhythm: string;
	minutesAvailable: number;
	run: FocusRun | null;
	updatedAt?: number;
}

const KEY = 'pilih-prioritas:v2';

export function fresh(): Saved {
	return {
		version: 2,
		stage: 'mulai',
		profile: structuredClone(DEFAULT_PROFILE),
		values: [],
		onboardingIndex: 0,
		items: [],
		decisions: [],
		checkpointsDone: 0,
		askedValues: [],
		extra: 0,
		topK: 1,
		budgetS: 60,
		deferrals: 0,
		xp: 0,
		badges: [],
		days: {},
		rhythm: '',
		minutesAvailable: 120,
		run: null
	};
}

function load(): Saved {
	try {
		if (typeof localStorage === 'undefined') return fresh();
		const raw = localStorage.getItem(KEY);
		if (!raw) return fresh();
		const parsed = JSON.parse(raw) as Partial<Saved>;
		if (parsed.version !== 2) return fresh();
		return { ...fresh(), ...parsed };
	} catch {
		return fresh();
	}
}

export const app = $state<Saved>(load());
export const storage = $state({ failed: false });

/** Which AI source the user picked: the shared default model or their own stored key. */
export const ai = $state<{ mode: 'default' | 'byok' }>({ mode: 'default' });

let afterSave: (() => void) | null = null;
export function onSaved(fn: () => void) {
	afterSave = fn;
}

export function persistSnapshot() {
	if (typeof window === 'undefined') return;
	try {
		localStorage.setItem(KEY, JSON.stringify($state.snapshot(app)));
		storage.failed = false;
	} catch {
		storage.failed = true;
	}
}

export function save() {
	if (typeof window === 'undefined') return;
	app.updatedAt = Date.now();
	persistSnapshot();
	afterSave?.();
}

export function resetAll() {
	Object.assign(app, fresh());
	save();
}

export function today(d = new Date()): string {
	return d.toLocaleDateString('sv-SE');
}

export function dayLog(): DayLog {
	const k = today();
	app.days[k] ??= { cycles: 0, minutes: 0, skipped: 0, water: 0 };
	return app.days[k];
}

export function uid(): string {
	return Math.random().toString(36).slice(2, 9);
}

export function itemById(id: string | null | undefined): Item | undefined {
	return app.items.find((i) => i.id === id);
}
