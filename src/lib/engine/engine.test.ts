import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Engine } from './engine.ts';

const engine = await Engine.fromBytes(readFileSync('static/engine.wasm'));
const items = ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id, tags: [], active: true }));

describe('engine (wasm)', () => {
	test('asks a duel first and ranks after answers', () => {
		const first = engine.analyze({ items, decisions: [] });
		expect(first.next.kind).toBe('duel');
		const decisions = [
			{ a: 'a', b: 'b', outcome: 'a', rtMs: 2000, kind: 'duel' },
			{ a: 'b', b: 'c', outcome: 'a', rtMs: 2500, kind: 'duel' },
			{ a: 'c', b: 'd', outcome: 'a', rtMs: 3000, kind: 'duel' }
		];
		const r = engine.analyze({ items, decisions, topK: 2, checkpointsDone: 1 });
		expect(r.ranking.map((x) => x.id)).toEqual(['a', 'b', 'c', 'd']);
	});

	test('checkpoint comes after five answers', () => {
		const ds = Array.from({ length: 5 }, (_, i) => ({
			a: items[i % 4].id,
			b: items[(i + 1) % 4].id,
			outcome: 'a',
			rtMs: 3000,
			kind: 'duel'
		}));
		const r = engine.analyze({ items, decisions: ds, checkpointsDone: 0 });
		expect(['recheck', 'cycle', 'values', 'confirm']).toContain(r.next.kind);
	});

	test('plan, break, tone, merge and errors', () => {
		const plan = engine.plan({
			ranking: items.map((x, i) => ({ id: x.id, mu: 2 - i, tags: [] })),
			hour: 9,
			minutesAvailable: 120,
			rhythm: 'pomodoro'
		});
		expect(plan.blocks[0].kind).toBe('focus');
		const brk = engine.onBreak({
			itemId: 'a',
			cyclesOnItem: 1,
			cyclesToday: 1,
			minutesToday: 25,
			hour: 10,
			state: 'jenuh',
			candidates: [
				{ id: 'a', mu: 1, tags: [] },
				{ id: 'b', mu: 0, tags: [] }
			]
		});
		expect(brk.action).toBe('ganti');
		expect(engine.tone({ context: 'mulai' }).tone).toBeDefined();
		expect(engine.merge([['a', 'b'], ['a', 'b']]).kendallW).toBeCloseTo(1);
		expect(() => engine.call('nope')).toThrow('unknown op');
	});
});

describe('focus group uncertainty', () => {
	test('including everyone is certain even with no evidence about order', () => {
		const pair = items.slice(0, 2);
		const all = engine.analyze({ items: pair, decisions: [], topK: 2 });
		const one = engine.analyze({ items: pair, decisions: [], topK: 1 });
		expect(all.certainty).toBe(1);
		expect(one.certainty).toBeGreaterThan(0);
		expect(one.certainty).toBeLessThan(1);
		expect(one.ranking.reduce((sum, item) => sum + item.pTop, 0)).toBeCloseTo(1);
	});
});
