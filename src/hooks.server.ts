import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { detectLocale, isBot, LOCALE_COOKIE, type Locale } from '#lib/i18n/locale.ts';

/** Public pages have one language per URL (good for search); the app follows the visitor. */
function localeFor(path: string, detected: Locale): Locale {
	if (path === '/en' || path.startsWith('/en/')) return 'en';
	if (path === '/' || path === '/id' || path.startsWith('/id/') || path === '/cara-kerja') return 'id';
	return detected;
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.requestId = crypto.randomUUID();
	const cookie = event.cookies.get(LOCALE_COOKIE);
	const cfCountry = event.request.headers.get('cf-ipcountry')?.trim().toUpperCase();
	const detected = detectLocale({
		cookie,
		// Set by Vercel's edge or Cloudflare Workers from the visitor IP; ignore Cloudflare XX/T1 sentinels.
		country:
			event.request.headers.get('x-vercel-ip-country') ??
			(cfCountry && cfCountry !== 'XX' && cfCountry !== 'T1' ? cfCountry : null),
		acceptLanguage: event.request.headers.get('accept-language')
	});
	const path = event.url.pathname;
	// Auto-translate by location for people, never for crawlers (they index each URL as-is).
	if (path === '/' && !cookie && detected === 'en' && event.request.method === 'GET' && !isBot(event.request.headers.get('user-agent')))
		redirect(308, '/en');
	const locale = localeFor(path, detected);
	event.locals.locale = locale;
	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%app.locale%', locale)
	});
	response.headers.append('Vary', 'Cookie');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	if (!response.headers.has('Referrer-Policy'))
		response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('X-Request-Id', event.locals.requestId);
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	if (event.url.protocol === 'https:')
		response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	const privatePath = ['/app', '/auth', '/api'].some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
	if (privatePath) {
		response.headers.set('Cache-Control', 'no-store');
	}
	// Private, session and error responses are never indexed, even if a page omits its meta tag.
	if (privatePath || response.status >= 400) {
		response.headers.set('X-Robots-Tag', 'noindex, nofollow');
	}
	return response;
};

export const handleError: HandleServerError = ({ event, kind }) => {
	if (kind !== 'unknown') return;
	const status = 500;
	const id = event.locals.requestId ?? crypto.randomUUID();
	// Provider exceptions may contain credentials or request payloads. Log only correlation data.
	console.error('request_failed', {
		id,
		status,
		method: event.request.method,
		route: event.route.id
	});
	return { message: 'Something went wrong. Please try again.', id };
};
