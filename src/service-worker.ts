/// <reference types="@sveltejs/kit" />
/// <reference lib="webworker" />

// Offline support: precache the app shell, build output and static files (including the
// Rust engine), serve them cache-first, and fall back to the cached /app shell offline.
// Auth, API and cross-origin requests (Convex, AI providers) always go to the network.

import { assets, immutable } from '$app/manifest';
import { version } from '$app/env';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE = `pp-${version}`;
const SHELL = '/app';
// Layout data for the client-rendered app (locale, sign-in state). Cached by path, ignoring the query.
const DATA = '/app/__data.json';
const ASSETS = ['/_app/env.js', ...immutable.map((a) => a.path), ...assets.map((a) => a.path as string)]
	.map((p) => (p.startsWith('/') ? p : `/${p}`))
	.filter((p) => !p.startsWith('/screenshots/'));

sw.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE);
			await cache.addAll(ASSETS);
			// Never persist a signed-in response. Store complete guest data, not partial invalidations.
			for (const path of [SHELL, DATA]) {
				const url = path === DATA ? DATA + '?x-sveltekit-invalidated=11' : SHELL;
				const response = await fetch(url, { credentials:'omit', cache:'reload' });
				if (!response.ok || response.redirected) throw new Error('Offline shell unavailable');
				await cache.put(path, response);
			}
			await sw.skipWaiting();
		})()
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) if (key.startsWith('pp-') && key !== CACHE) await caches.delete(key);
			await sw.clients.claim();
		})()
	);
});

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin) return;
	if (url.pathname.startsWith('/auth/') || url.pathname.startsWith('/api/')) return;

	event.respondWith(
		(async () => {
			const cache = await caches.open(CACHE);
			if (ASSETS.includes(url.pathname)) {
				const hit = await cache.match(url.pathname);
				if (hit) return hit;
			}
			try {
				const res = await fetch(req);
				return res;
			} catch {
				if (req.mode === 'navigate' && url.pathname.startsWith('/app')) {
					const shell = await cache.match(SHELL, {ignoreVary:true});
					if (shell) return shell;
				}
				if (url.pathname === DATA) {
					const data = await cache.match(DATA, {ignoreVary:true});
					if (data) return data;
				}
				const hit = (await cache.match(req)) ?? (await cache.match(url.pathname));
				if (hit) return hit;
				return new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } });
			}
		})()
	);
});
