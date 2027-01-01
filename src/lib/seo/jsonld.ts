// Structured data for the public, server-rendered pages. Every claim here comes from
// copy that is visible on that same page; no invented FAQ entries, ratings or stats.

import type { Locale } from '#lib/i18n/locale.ts';
import { BRAND, PUBLISHER } from './brand.ts';
import { HOME_PATH, HOW_PATH, LANDING } from './copy.ts';

const CONTEXT = 'https://schema.org';

function organization(base: string) {
	return {
		'@context': CONTEXT,
		'@type': 'Organization',
		name: PUBLISHER.name,
		url: PUBLISHER.url,
		logo: `${base}/icons/icon-512.png`
	};
}

export function landingJsonLd(locale: Locale, base: string) {
	const c = LANDING[locale];
	const other: Locale = locale === 'id' ? 'en' : 'id';
	const home = base + HOME_PATH[locale];
	return [
		{
			'@context': CONTEXT,
			'@type': 'WebSite',
			name: BRAND[locale],
			alternateName: BRAND[other],
			url: home,
			description: c.description,
			inLanguage: locale,
			publisher: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url }
		},
		{
			'@context': CONTEXT,
			'@type': 'WebApplication',
			name: BRAND[locale],
			alternateName: BRAND[other],
			url: home,
			description: c.description,
			applicationCategory: 'ProductivityApplication',
			operatingSystem: 'Web, Android, iOS, Windows, macOS, Linux',
			browserRequirements: 'Requires JavaScript and WebAssembly',
			inLanguage: locale,
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
			featureList: c.features.map((f) => f.title),
			publisher: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url }
		},
		{
			'@context': CONTEXT,
			'@type': 'HowTo',
			name: c.howTitle,
			totalTime: 'PT5M',
			step: c.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, text: s.text }))
		},
		{
			'@context': CONTEXT,
			'@type': 'FAQPage',
			mainEntity: c.faq.map((f) => ({
				'@type': 'Question',
				name: f.q,
				acceptedAnswer: { '@type': 'Answer', text: f.a }
			}))
		},
		organization(base),
		{
			'@context': CONTEXT,
			'@type': 'BreadcrumbList',
			itemListElement: [{ '@type': 'ListItem', position: 1, name: BRAND[locale], item: home }]
		}
	];
}

export function howJsonLd(
	locale: Locale,
	base: string,
	article: { h1: string; description: string }
) {
	const home = base + HOME_PATH[locale];
	const here = base + HOW_PATH[locale];
	return [
		{
			'@context': CONTEXT,
			'@type': 'TechArticle',
			headline: article.h1,
			description: article.description,
			inLanguage: locale,
			url: here,
			about: ['Pairwise comparison', 'Bradley–Terry model', 'Prioritization', 'Pomodoro Technique'],
			author: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url },
			publisher: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url },
			isPartOf: { '@type': 'WebApplication', name: BRAND[locale], url: home }
		},
		{
			'@context': CONTEXT,
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: BRAND[locale], item: home },
				{ '@type': 'ListItem', position: 2, name: article.h1, item: here }
			]
		}
	];
}
