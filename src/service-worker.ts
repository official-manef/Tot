/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />

import { assets, immutable } from '$app/manifest';
import { version } from '$app/env';
import { isAppCache, obsoleteCaches, offlineRoute } from './lib/pwa/cache.ts';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = 'tot-shell-' + version;
const SHELL = '/app';
const DATA = '/app/__data.json';
const ASSETS = new Set(['/_app/env.js', ...immutable.map(a => a.path), ...assets.map(a => a.path as string)]
	.map(path => path.startsWith('/') ? path : '/' + path)
	.filter(path => !path.startsWith('/screenshots/') && path !== '/og.png'));
const required = [...ASSETS, SHELL, DATA];

async function missing(cache: Cache) {
	const paths = new Set((await cache.keys()).map(req => new URL(req.url).pathname));
	return required.filter(path => !paths.has(path));
}

// Never store a signed-in response, redirect, or partial layout invalidation.
// Update only missing files during repair so a failed fetch cannot erase good files.
async function populate(cache: Cache, paths: string[]) {
	const opts: RequestInit = { credentials: 'omit', cache: 'reload', redirect: 'error' };
	const files = paths.filter(path => ASSETS.has(path));
	if (files.length) await cache.addAll(files.map(path => new Request(path, opts)));
	for (const path of [SHELL, DATA]) {
		if (!paths.includes(path)) continue;
		const response = await fetch(path === DATA ? DATA + '?x-sveltekit-invalidated=11' : path, opts);
		const type = response.headers.get('content-type') ?? '';
		if (!response.ok || !type.includes(path === DATA ? 'json' : 'text/html')) throw Error('Invalid offline shell');
		await cache.put(path, response);
	}
}

async function install() {
	const existed = await caches.has(CACHE);
	try {
		await populate(await caches.open(CACHE), required);
	} catch (error) {
		if (!existed) await caches.delete(CACHE);
		throw error;
	}
	// The browser activates on first install or once the last old client closes.
	// Otherwise wait for the explicit update button.
}

async function clean() {
	const names = await caches.keys();
	const windows = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
	const busy = Boolean(sw.registration.installing || sw.registration.waiting);
	const old = obsoleteCaches(names, CACHE, windows.length > 1, busy);
	const deleted = await Promise.all(old.map(name => caches.delete(name)));
	return { removed: deleted.filter(Boolean).length, deferred: windows.length > 1 || busy };
}

sw.addEventListener('install', event => event.waitUntil(install()));
sw.addEventListener('activate', event => event.waitUntil((async () => {
	await sw.clients.claim();
	await clean().catch(() => undefined);
})()));

async function manage(action: string) {
	const cache = await caches.open(CACHE);
	if (action === 'repair') {
		if (sw.registration.installing || sw.registration.waiting) throw Error('Update pending');
		await populate(cache, await missing(cache));
	}
	const ready = (await missing(cache)).length === 0;
	const result = ready && action !== 'status' ? await clean() : { removed: 0, deferred: false };
	return { ready, version, ...result };
}

sw.addEventListener('message', event => {
	if (event.origin !== sw.location.origin) return;
	const action = event.data?.tot;
	if (action === 'activate') {
		event.waitUntil(sw.skipWaiting());
	} else if (['clean', 'repair', 'status'].includes(action) && event.ports[0]) {
		event.waitUntil(manage(action).then(
			result => event.ports[0].postMessage(result),
			() => event.ports[0].postMessage({ error: true })
		));
	}
});

async function asset(request: Request, path: string) {
	try {
		const hit = await caches.match(path, { cacheName: CACHE, ignoreVary: true });
		if (hit) return hit;
		// A second tab may still request a lazy chunk from the previous deployment.
		if (!ASSETS.has(path) && path.startsWith('/_app/immutable/')) {
			for (const name of (await caches.keys()).filter(isAppCache)) {
				const old = await caches.match(path, { cacheName: name, ignoreVary: true });
				if (old) return old;
			}
		}
	} catch { /* Storage can be unavailable. Keep online requests working. */ }
	return fetch(request);
}

async function networkFirst(request: Request, route: 'app' | 'home' | 'data') {
	let response: Response | undefined;
	try {
		response = await fetch(request, { signal: AbortSignal.timeout?.(9000) });
		if (response.status < 500) return response;
	} catch { /* Try the guest copy below. */ }
	const fallback = await caches.match(route === 'data' ? DATA : SHELL, { cacheName: CACHE, ignoreVary: true }).catch(() => undefined);
	if (fallback && route === 'home') return Response.redirect(new URL('/app?source=pwa', sw.location.origin).href);
	return fallback ?? response ?? new Response('Offline · TOT', { status: 503, headers: { 'Content-Type': 'text/plain' } });
}

sw.addEventListener('fetch', event => {
	const req = event.request;
	const url = new URL(req.url);
	if (req.method !== 'GET' || req.headers.has('range') || url.origin !== sw.location.origin) return;
	const path = url.pathname;
	if (ASSETS.has(path) || path.startsWith('/_app/immutable/')) {
		event.respondWith(asset(req, path));
		return;
	}
	const route = offlineRoute(path, req.mode === 'navigate');
	if (route) event.respondWith(networkFirst(req, route));
});

sw.addEventListener('notificationclick', event => {
	event.notification.close();
	event.waitUntil((async () => {
		const windows = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
		const app = windows.find(client => new URL(client.url).pathname === SHELL);
		if (app) await app.focus();
		else await sw.clients.openWindow('/app?stage=fokus');
	})());
});
