import { isRedirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { expect, test } from 'vitest';
import { handle } from './hooks.server.ts';

const BROWSER_UA =
	'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const GOOGLEBOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

function makeEvent(input: {
	path: string;
	protocol?: 'http' | 'https';
	headers?: Record<string, string>;
	cookie?: string | null;
	method?: string;
}): RequestEvent {
	const protocol = input.protocol ?? 'https';
	const url = new URL(`${protocol}://tot.manef.dev${input.path}`);
	return {
		cookies: {
			get: (name: string) => (name === 'pp_lang' ? (input.cookie ?? undefined) : undefined)
		},
		request: new Request(url, {
			method: input.method ?? 'GET',
			headers: input.headers
		}),
		url,
		locals: {}
	} as unknown as RequestEvent;
}

async function invoke(input: Parameters<typeof makeEvent>[0] & { resolveStatus?: number }) {
	const event = makeEvent(input);
	try {
		const response = await handle({
			event,
			resolve: async (resolved, opts) => {
				const html = opts?.transformPageChunk
					? ((await opts.transformPageChunk({ html: '<html lang="%app.locale%">', done: true })) ?? '')
					: '<html>';
				return new Response(html, {
					status: input.resolveStatus ?? 200,
					headers: { 'content-type': 'text/html' }
				});
			}
		});
		return { event, response, redirect: null };
	} catch (error) {
		if (isRedirect(error)) return { event, response: null, redirect: error };
		throw error;
	}
}

test('x-vercel-ip-country ID keeps / on Indonesian despite Accept-Language en-US', async () => {
	const result = await invoke({
		path: '/',
		headers: {
			'x-vercel-ip-country': 'ID',
			'accept-language': 'en-US',
			'user-agent': BROWSER_UA
		}
	});
	expect(result.redirect).toBeNull();
	expect(result.response?.status).toBe(200);
	expect(result.event.locals.locale).toBe('id');
	expect(await result.response!.text()).toContain('lang="id"');
});

test('cf-ipcountry ID keeps / on Indonesian despite Accept-Language en-US', async () => {
	const result = await invoke({
		path: '/',
		headers: {
			'cf-ipcountry': 'ID',
			'accept-language': 'en-US',
			'user-agent': BROWSER_UA
		}
	});
	expect(result.redirect).toBeNull();
	expect(result.response?.status).toBe(200);
	expect(result.event.locals.locale).toBe('id');
	expect(await result.response!.text()).toContain('lang="id"');
});

test('x-vercel-ip-country takes precedence over cf-ipcountry when both are present', async () => {
	const vercelId = await invoke({
		path: '/',
		headers: {
			'x-vercel-ip-country': 'ID',
			'cf-ipcountry': 'US',
			'accept-language': 'en-US',
			'user-agent': BROWSER_UA
		}
	});
	expect(vercelId.redirect).toBeNull();
	expect(vercelId.response?.status).toBe(200);
	expect(vercelId.event.locals.locale).toBe('id');

	const vercelUs = await invoke({
		path: '/',
		headers: {
			'x-vercel-ip-country': 'US',
			'cf-ipcountry': 'ID',
			'accept-language': 'en-US',
			'user-agent': BROWSER_UA
		}
	});
	expect(vercelUs.redirect).toMatchObject({ status: 308, location: '/en' });
	expect(vercelUs.response).toBeNull();
});

test('cf-ipcountry US with Accept-Language en-US and a non-bot UA redirects / to /en', async () => {
	const result = await invoke({
		path: '/',
		headers: {
			'cf-ipcountry': 'US',
			'accept-language': 'en-US',
			'user-agent': BROWSER_UA
		}
	});
	expect(result.redirect).toMatchObject({ status: 308, location: '/en' });
	expect(result.response).toBeNull();
});

test('cf-ipcountry XX and T1 fall back to Accept-Language instead of forcing English', async () => {
	for (const sentinel of ['XX', 'T1', 'xx']) {
		const idVisitor = await invoke({
			path: '/',
			headers: {
				'cf-ipcountry': sentinel,
				'accept-language': 'id-ID,id;q=0.9',
				'user-agent': BROWSER_UA
			}
		});
		expect(idVisitor.redirect).toBeNull();
		expect(idVisitor.response?.status).toBe(200);
		expect(idVisitor.event.locals.locale).toBe('id');

		const enVisitor = await invoke({
			path: '/',
			headers: {
				'cf-ipcountry': sentinel,
				'accept-language': 'en-US,en;q=0.9',
				'user-agent': BROWSER_UA
			}
		});
		expect(enVisitor.redirect).toMatchObject({ status: 308, location: '/en' });
	}
});

test('Googlebot with cf-ipcountry US is never redirected from /', async () => {
	const result = await invoke({
		path: '/',
		headers: {
			'cf-ipcountry': 'US',
			'accept-language': 'en-US',
			'user-agent': GOOGLEBOT_UA
		}
	});
	expect(result.redirect).toBeNull();
	expect(result.response?.status).toBe(200);
	expect(result.event.locals.locale).toBe('id');
});

test('/id is always Indonesian even for an English visitor', async () => {
	const result = await invoke({
		path: '/id',
		headers: { 'cf-ipcountry': 'US', 'accept-language': 'en-US', 'user-agent': BROWSER_UA }
	});
	expect(result.redirect).toBeNull();
	expect(result.response?.status).toBe(200);
	expect(result.event.locals.locale).toBe('id');
	expect(await result.response!.text()).toContain('lang="id"');
});

test('/auth/token and /api/health get Cache-Control no-store plus security headers', async () => {
	for (const path of ['/auth/token', '/api/health']) {
		const result = await invoke({
			path,
			headers: { 'user-agent': BROWSER_UA }
		});
		expect(result.redirect).toBeNull();
		expect(result.response?.status).toBe(200);
		const headers = result.response!.headers;
		expect(headers.get('cache-control')).toBe('no-store');
		expect(headers.get('x-frame-options')).toBe('DENY');
		expect(headers.get('x-content-type-options')).toBe('nosniff');
		expect(headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=()');
		expect(headers.get('x-request-id')).toBe(result.event.locals.requestId);
		expect(headers.get('x-request-id')).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
		);
	}
});

test('private and error responses carry X-Robots-Tag noindex, nofollow', async () => {
	for (const path of ['/app', '/app/anything', '/auth/token', '/api/health']) {
		const result = await invoke({ path, headers: { 'user-agent': BROWSER_UA } });
		expect(result.response!.headers.get('x-robots-tag')).toBe('noindex, nofollow');
	}
	const notFound = await invoke({ path: '/missing', headers: { 'user-agent': BROWSER_UA }, resolveStatus: 404 });
	expect(notFound.response!.headers.get('x-robots-tag')).toBe('noindex, nofollow');
	const failed = await invoke({ path: '/', headers: { 'user-agent': BROWSER_UA }, resolveStatus: 500 });
	expect(failed.response!.headers.get('x-robots-tag')).toBe('noindex, nofollow');
	for (const path of ['/', '/en', '/cara-kerja', '/en/how-it-works', '/robots.txt', '/sitemap.xml']) {
		const result = await invoke({ path, headers: { 'user-agent': GOOGLEBOT_UA } });
		expect(result.response!.headers.get('x-robots-tag')).toBeNull();
	}
});

test('HTTPS requests get Strict-Transport-Security', async () => {
	const https = await invoke({
		path: '/',
		protocol: 'https',
		headers: { 'user-agent': BROWSER_UA }
	});
	expect(https.response?.headers.get('strict-transport-security')).toBe(
		'max-age=31536000; includeSubDomains'
	);

	const http = await invoke({
		path: '/',
		protocol: 'http',
		headers: { 'user-agent': BROWSER_UA }
	});
	expect(http.response?.headers.get('strict-transport-security')).toBeNull();
});
