import { expect, test } from 'vitest';
import { QUOTES, QUOTES_EN, QUOTE_COUNT, pickQuote } from './quotes.ts';
import { QUESTIONS } from './onboarding.ts';
import { TAG_BY_KEY } from './tags.ts';
import { SUGGESTIONS } from './suggestions.ts';
import { extractJson } from '../../convex/prompts.ts';

test('exactly 100 unique quotes across three tones', () => {
	expect(QUOTE_COUNT).toBe(100);
	const all = [...QUOTES.lembut, ...QUOTES.seimbang, ...QUOTES.tegas];
	expect(new Set(all).size).toBe(100);
});

test('quotes rotate without repeats until a tone is exhausted', () => {
	const seen = new Set<string>();
	for (let i = 0; i < QUOTES.tegas.length; i++) seen.add(pickQuote('tegas', 0.37));
	expect(seen.size).toBe(QUOTES.tegas.length);
});

test('value questions only use known tags', () => {
	for (const q of QUESTIONS.filter((x) => x.kind === 'value')) {
		expect(TAG_BY_KEY.has(q.a.value!)).toBe(true);
		expect(TAG_BY_KEY.has(q.b.value!)).toBe(true);
	}
});

test('every suggestion key the engine emits has copy', () => {
	for (const k of ['air', 'mata', 'regang', 'napas', 'postur', 'jalan', 'camilan', 'tanpa_layar', 'redup'])
		expect(SUGGESTIONS[k]).toBeDefined();
});

test('AI JSON extraction tolerates surrounding text', () => {
	expect(extractJson('Here: {"parts":["a","b"]} done')).toEqual({ parts: ['a', 'b'] });
	expect(() => extractJson('no json')).toThrow();
});

test('every quote has an English version', () => {
	for (const tone of ['lembut', 'seimbang', 'tegas'] as const) {
		expect(QUOTES_EN[tone].length).toBe(QUOTES[tone].length);
		expect(new Set(QUOTES_EN[tone]).size).toBe(QUOTES[tone].length);
	}
});
