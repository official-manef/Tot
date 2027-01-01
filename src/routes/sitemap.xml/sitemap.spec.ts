import { expect, test, vi } from 'vitest';
import { GET } from './+server.ts';

vi.mock('#lib/seo/site.ts', () => ({ origin: () => 'https://tot.manef.dev' }));

test('sitemap returns XML with only indexable canonical URLs and reciprocal alternates', async () => {
	const response = GET();
	expect(response.status).toBe(200);
	expect(response.headers.get('content-type')).toBe('application/xml; charset=utf-8');
	expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
	const xml = await response.text();
	expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
	expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">');
	expect(xml.trimEnd().endsWith('</urlset>')).toBe(true);

	const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
	expect(locs).toEqual([
		'https://tot.manef.dev/id',
		'https://tot.manef.dev/en',
		'https://tot.manef.dev/cara-kerja',
		'https://tot.manef.dev/en/how-it-works'
	]);
	for (const loc of locs) {
		expect(loc).not.toMatch(/\/(app|auth|api)(\/|$)/);
		expect(loc).not.toMatch(/\?/);
		expect(loc).not.toMatch(/#/);
	}

	const alternates = [...xml.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((m) => ({
		hreflang: m[1],
		href: m[2]
	}));
	expect(alternates).toHaveLength(locs.length * 3);
	for (const hreflang of ['id', 'en', 'x-default']) {
		expect(alternates.filter((a) => a.hreflang === hreflang)).toHaveLength(locs.length);
	}
});
