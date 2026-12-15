// Engine instance and request builders shared by screens.

import { Engine, loadEngine } from '#lib/engine/engine.ts';
import type { Analysis, Profile } from '#lib/engine/types.ts';
import { app, dayLog } from './app.svelte.ts';

export const rt = $state<{ engine: Engine | null; error: string }>({ engine: null, error: '' });

export async function initEngine() {
	try {
		rt.engine = await loadEngine();
	} catch (e) {
		rt.error = e instanceof Error ? e.message : String(e);
	}
}

export function rankRequest(overrides: Record<string, unknown> = {}) {
	return {
		items: app.items,
		decisions: app.decisions,
		values: app.values,
		topK: app.topK,
		budgetS: app.budgetS,
		checkpointsDone: app.checkpointsDone,
		askedValues: app.askedValues,
		extra: app.extra,
		...overrides
	};
}

export function analyze(overrides: Record<string, unknown> = {}): Analysis | null {
	if (!rt.engine) return null;
	return rt.engine.analyze(JSON.parse(JSON.stringify(rankRequest(overrides))));
}

export function profileJson(): Profile {
	return JSON.parse(JSON.stringify(app.profile));
}

export function toneFor(context: string) {
	if (!rt.engine) return { tone: 'seimbang' as const, score: 0.5, reason: '' };
	const d = dayLog();
	return rt.engine.tone({
		profile: profileJson(),
		context,
		skipped: d.skipped,
		completed: d.cycles,
		deferrals: app.deferrals
	});
}

export function nowHour(d = new Date()): number {
	return d.getHours() + d.getMinutes() / 60;
}
