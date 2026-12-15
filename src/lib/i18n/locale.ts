// Language selection. Order: explicit choice (cookie) → visitor country (edge header) →
// browser Accept-Language → Indonesian. Crawlers get the language of the URL they request.

export const LOCALES = ['id', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'id';
export const LOCALE_COOKIE = 'pp_lang';

/** Countries where Indonesian (or a close Malay variant) is the expected default. */
const ID_COUNTRIES = new Set(['ID', 'TL']);

export function isLocale(v: unknown): v is Locale {
	return typeof v === 'string' && (LOCALES as readonly string[]).includes(v);
}

export function detectLocale(input: {
	cookie?: string | null;
	country?: string | null;
	acceptLanguage?: string | null;
}): Locale {
	if (isLocale(input.cookie)) return input.cookie;
	const country = input.country?.toUpperCase();
	if (country) return ID_COUNTRIES.has(country) ? 'id' : 'en';
	const al = (input.acceptLanguage ?? '').toLowerCase();
	const first = al.split(',')[0]?.trim() ?? '';
	if (first.startsWith('id') || first.startsWith('ms')) return 'id';
	if (first) return 'en';
	return DEFAULT_LOCALE;
}

const BOT = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora|whatsapp|telegram|discord|preview|gptbot|claude|perplexity|google-extended|ccbot/i;
export function isBot(ua: string | null | undefined): boolean {
	return BOT.test(ua ?? '');
}
