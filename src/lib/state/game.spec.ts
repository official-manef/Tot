import { expect, test, vi } from 'vitest';
import { saveAnswer, XP } from './game.ts';

const { state, snapshots } = vi.hoisted(() => ({
	state: { xp: 0, badges: [] as string[] },
	snapshots: [] as { xp: number; badges: string[] }[]
}));

vi.mock('./app.svelte.ts', () => ({
	app: state,
	save: () => snapshots.push(structuredClone(state))
}));
vi.mock('#lib/i18n/i18n.svelte.ts', () => ({ t: (s: string) => s }));

test('each answer persists once with its rewards, including replay without new XP', () => {
	saveAnswer(XP.duel, ['pertama']);
	const first = { xp: XP.duel, badges: ['pertama'] };
	expect(snapshots).toEqual([first]);
	saveAnswer(0, ['pertama']);
	expect(snapshots).toEqual([first, first]);
	saveAnswer(XP.checkpoint, ['pelurus']);
	expect(snapshots).toEqual([first, first, {
		xp: XP.duel + XP.checkpoint, badges: ['pertama', 'pelurus']
	}]);
});
