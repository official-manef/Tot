import { expect, test } from 'vitest';
import { mergeInput } from './results.ts';

test('merge accepts one or multiple multiline exports, preserving order and original spelling', () => {
	const text = JSON.stringify({
		kind: 'pilih-prioritas/result', version: 2,
		ranking: [{ id: 'a', title: 'Study  Rust' }, { id: 'b', title: 'Plan } { today' }]
	}, null, 2);
	const mine = ['Plan } { today', 'Study Rust'];
	const one = mergeInput(mine, text);
	expect(one.lists).toEqual([['plan } { today', 'study rust'], ['study rust', 'plan } { today']]);
	const many = mergeInput(mine, text + '\r\n\r\n' + text);
	expect(many.lists).toEqual([...one.lists, one.lists[1]]);
	expect(many.titles.get('study rust')).toBe('Study Rust');
});

test('malformed, repeated or missing entries cannot count as additional voters', () => {
	for (const ranking of [null, [], 'report', [{}], [{title: ''}], [{title: 'A'}, {title: ' a '}], Array(61).fill({title: 'x'})]) {
		expect(() => mergeInput(['A'], JSON.stringify({ranking}))).toThrow();
	}
	expect(() => mergeInput(['A'], 'x'.repeat(256001))).toThrow('size');
	expect(mergeInput(['A'], '{"ranking":[{"title":"__proto__"}]}').titles.get('__proto__')).toBe('__proto__');
});
