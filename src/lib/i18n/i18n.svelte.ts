import { EN, EN_PATTERNS } from './en.ts';
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from './locale.ts';

export const i18n = $state<{ locale: Locale }>({ locale: DEFAULT_LOCALE });

/**
 * Translate an Indonesian source string. Indonesian is the source language, so it is
 * returned as-is; English comes from the dictionary, then from patterns for strings with
 * numbers (engine messages), then falls back to the source text.
 */
export function t(source: string, vars?: Record<string, string | number>): string {
	let out = source;
	if (i18n.locale === 'en') {
		const hit = EN[source];
		if (hit !== undefined) out = hit;
		else {
			for (const [re, fn] of EN_PATTERNS) {
				const m = source.match(re);
				if (m) {
					out = fn(m);
					break;
				}
			}
		}
	}
	if (vars) for (const [k, v] of Object.entries(vars)) out = out.replaceAll(`{${k}}`, String(v));
	return out;
}

export function setLocale(locale: Locale) {
	i18n.locale = locale;
	document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
	document.documentElement.lang = locale;
}
