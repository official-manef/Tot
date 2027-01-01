import { expect, test } from 'vitest';
import { BRAND } from './brand.ts';
import { HOME_PATH, HOW_PATH, HOW_SEO, LANDING } from './copy.ts';
import { howJsonLd, landingJsonLd } from './jsonld.ts';

const BASE = 'https://tot.manef.dev';

test('public titles and descriptions are unique, non-brand-first, and bounded in length', () => {
	const entries = [
		...(['id', 'en'] as const).map((l) => ({ key: `home-${l}`, ...LANDING[l] })),
		...(['id', 'en'] as const).map((l) => ({ key: `how-${l}`, ...HOW_SEO[l] }))
	];
	expect(new Set(entries.map((e) => e.title)).size).toBe(entries.length);
	expect(new Set(entries.map((e) => e.description)).size).toBe(entries.length);
	for (const entry of entries) {
		expect(entry.title.toLowerCase().startsWith(BRAND.id.toLowerCase())).toBe(false);
		expect(entry.title.toLowerCase().startsWith(BRAND.en.toLowerCase())).toBe(false);
		expect(entry.title.length).toBeGreaterThan(30);
		expect(entry.title.length).toBeLessThanOrEqual(75);
		expect(entry.description.length).toBeGreaterThan(80);
		expect(entry.description.length).toBeLessThanOrEqual(180);
	}
});

test('landing JSON-LD contains valid WebSite, WebApplication, Organization and BreadcrumbList', () => {
	for (const locale of ['id', 'en'] as const) {
		const blocks = landingJsonLd(locale, BASE);
		const parsed = blocks.map((block) => JSON.parse(JSON.stringify(block)) as Record<string, unknown>);
		const types = parsed.map((block) => block['@type']);
		expect(types).toEqual(
			expect.arrayContaining(['WebSite', 'WebApplication', 'Organization', 'BreadcrumbList'])
		);
		for (const block of parsed) expect(block['@context']).toBe('https://schema.org');

		const website = parsed.find((b) => b['@type'] === 'WebSite')!;
		const app = parsed.find((b) => b['@type'] === 'WebApplication')!;
		expect(website.url).toBe(BASE + HOME_PATH[locale]);
		expect(website.inLanguage).toBe(locale);
		expect(app.url).toBe(BASE + HOME_PATH[locale]);
		expect(app.inLanguage).toBe(locale);

		const faq = parsed.find((b) => b['@type'] === 'FAQPage')!;
		const questions = (faq.mainEntity as { name: string; acceptedAnswer: { text: string } }[]).map((q) => ({
			q: q.name,
			a: q.acceptedAnswer.text
		}));
		expect(questions).toEqual(LANDING[locale].faq);

		const howto = parsed.find((b) => b['@type'] === 'HowTo')!;
		const steps = (howto.step as { name: string; text: string }[]).map((s) => ({ name: s.name, text: s.text }));
		expect(steps).toEqual(LANDING[locale].steps);

		const crumbs = parsed.find((b) => b['@type'] === 'BreadcrumbList')!;
		expect(crumbs.itemListElement).toEqual([
			{ '@type': 'ListItem', position: 1, name: BRAND[locale], item: BASE + HOME_PATH[locale] }
		]);
	}
});

test('how-it-works JSON-LD uses self-canonical TechArticle and visible two-level breadcrumb', () => {
	const h1 = { id: 'Cara kerja Pilih Prioritas', en: 'How Pick Priorities works' } as const;
	for (const locale of ['id', 'en'] as const) {
		const blocks = howJsonLd(locale, BASE, { h1: h1[locale], description: HOW_SEO[locale].description });
		const parsed = blocks.map((block) => JSON.parse(JSON.stringify(block)) as Record<string, unknown>);
		const article = parsed.find((b) => b['@type'] === 'TechArticle')!;
		expect(article.url).toBe(BASE + HOW_PATH[locale]);
		expect(article.headline).toBe(h1[locale]);
		expect(article.description).toBe(HOW_SEO[locale].description);
		const crumbs = parsed.find((b) => b['@type'] === 'BreadcrumbList')!;
		expect(crumbs.itemListElement).toEqual([
			{ '@type': 'ListItem', position: 1, name: BRAND[locale], item: BASE + HOME_PATH[locale] },
			{ '@type': 'ListItem', position: 2, name: h1[locale], item: BASE + HOW_PATH[locale] }
		]);
	}
});
