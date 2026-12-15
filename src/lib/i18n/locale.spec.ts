import { expect, test } from 'vitest';
import { detectLocale, isBot } from './locale.ts';

test('explicit choice wins over IP and browser', () => {
	expect(detectLocale({ cookie: 'en', country: 'ID', acceptLanguage: 'id' })).toBe('en');
	expect(detectLocale({ cookie: 'id', country: 'US', acceptLanguage: 'en-US' })).toBe('id');
});

test('visitor country decides when there is no choice', () => {
	expect(detectLocale({ country: 'ID', acceptLanguage: 'en-US' })).toBe('id');
	expect(detectLocale({ country: 'us' })).toBe('en');
	expect(detectLocale({ country: 'SG', acceptLanguage: 'id' })).toBe('en');
});

test('browser language is the fallback, then Indonesian', () => {
	expect(detectLocale({ acceptLanguage: 'id-ID,id;q=0.9' })).toBe('id');
	expect(detectLocale({ acceptLanguage: 'en-GB,en;q=0.8' })).toBe('en');
	expect(detectLocale({})).toBe('id');
	expect(detectLocale({ cookie: 'fr' })).toBe('id');
});

test('crawlers are recognised so they are never redirected', () => {
	expect(isBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
	expect(isBot('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)')).toBe(true);
	expect(isBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36')).toBe(false);
});
