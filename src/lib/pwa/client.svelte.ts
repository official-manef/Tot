import { dev, version } from '$app/env';
import { app, storage } from '#lib/state/app.svelte.ts';
import { cloud } from '#lib/state/cloud.svelte.ts';

export const build = version;
export const pwa = $state({
	available: false, offline: false, cached: null as boolean | null,
	pending: false, snoozed: false, applying: false, checking: false, installing: false,
	working: false, feedback: '', updated: false, editing: false
});
let registration: ServiceWorkerRegistration | undefined;
let lastCheck = 0;
let reloadNeeded = false;
let cancelReload: ReturnType<typeof setTimeout> | undefined;
const noticeKey = 'tot:applied';
const draftFields = 'main input[type=text], main textarea, dialog textarea:not([readonly]), dialog input[type=password], dialog input[type=text]';

export function blocked() {
	if (app.run) return 'timer';
	if (storage.failed) return 'storage';
	if (cloud.sync === 'syncing') return 'sync';
	if (document.querySelector('dialog[open]:not(:has(.pwa-settings))') ||
		Array.from(document.querySelectorAll<HTMLInputElement>(draftFields)).some(el => el.value.trim())) return 'draft';
	return '';
}

type CacheInfo = { version: string; ready: boolean; removed: number; deferred: boolean; error?: boolean };
function request(worker: ServiceWorker, action: string) {
	return new Promise<CacheInfo>((resolve, reject) => {
		const channel = new MessageChannel();
		const stop = () => { channel.port1.close(); clearTimeout(timeout); };
		const timeout = setTimeout(() => { stop(); reject(Error('Timeout')); }, action === 'repair' ? 30000 : 4500);
		channel.port1.onmessage = ({data}) => {
			stop();
			if (data?.error || typeof data?.ready !== 'boolean') reject(Error('Cache unavailable'));
			else resolve(data);
		};
		worker.postMessage({ tot: action }, [channel.port2]);
	});
}

export async function inspect(action: 'status' | 'repair' | 'clean' = 'status', silent = false) {
	const worker = registration?.active;
	if (pwa.working) return;
	if (!worker || worker.state === 'redundant') {
		if (action === 'repair') await checkUpdate();
		else if (!silent) pwa.feedback = 'unavailable';
		return;
	}
	pwa.working = true;
	try {
		const info = await request(worker, action);
		if (registration?.active !== worker) return;
		pwa.cached = info.ready;
		if (Number(info.version) > Number(version)) {
			reloadNeeded = true;
			pwa.pending = true;
		}
		if (!silent && action !== 'status') pwa.feedback = !info.ready ? 'incomplete'
			: info.deferred ? 'shared' : action === 'repair' ? 'repaired' : info.removed ? 'cleaned' : 'clean';
	} catch {
		pwa.cached = null;
		if (!silent) pwa.feedback = 'unavailable';
	} finally {
		pwa.working = false;
	}
}

function watch() {
	const worker = registration?.installing;
	pwa.installing = Boolean(worker);
	if (registration?.waiting) {
		pwa.pending = true;
		pwa.feedback = '';
	}
	if (!worker) return;
	worker.addEventListener('statechange', function changed() {
		if (worker.state === 'installed' && registration?.active) {
			pwa.pending = true;
			pwa.snoozed = false;
			pwa.feedback = '';
		}
		if (['installed', 'activated', 'redundant'].includes(worker.state)) {
			pwa.installing = false;
			worker.removeEventListener('statechange', changed);
			if (worker.state === 'redundant' && !registration?.waiting)
				pwa.feedback = registration?.active ? 'error' : 'unavailable';
		}
	});
}

export async function checkUpdate(manual = true) {
	if (pwa.offline || pwa.checking || pwa.installing || pwa.applying) return;
	if (!manual && (Date.now() - lastCheck < 60000 || document.hidden)) return;
	lastCheck = Date.now();
	pwa.checking = true;
	if (manual) pwa.feedback = '';
	try {
		// An unsuccessful first install can leave a registration object with no
		// workers. Calling update() on that stale object can never recover it.
		const current = await navigator.serviceWorker.getRegistration();
		if (!current?.active && !current?.installing && !current?.waiting) {
			bind(await navigator.serviceWorker.register('/service-worker.js', { type:'module', updateViaCache:'none' }));
		} else {
			bind(current);
			if (!current.installing && !current.waiting) await current.update();
		}
		if (registration?.waiting) pwa.pending = true;
		if (manual && !pwa.pending && !pwa.installing && !pwa.feedback)
			pwa.feedback = registration?.active ? 'current' : 'unavailable';
		if (!pwa.installing && !pwa.pending) await inspect('clean', true);
	} catch {
		if (manual) pwa.feedback = registration?.active ? 'error' : 'unavailable';
	} finally {
		pwa.checking = false;
	}
}

function reload() {
	clearTimeout(cancelReload);
	if (blocked() || !navigator.onLine) {
		pwa.applying = false;
		pwa.feedback = 'paused';
		return;
	}
	try { sessionStorage.setItem(noticeKey, '1'); } catch { /* Optional confirmation. */ }
	location.reload();
}

function changed() {
	if (pwa.applying) {
		reload();
		return;
	}
	// Another window can activate the new worker. Never reload this one without consent.
	if (pwa.pending) {
		reloadNeeded = true;
		pwa.snoozed = false;
	}
	if (pwa.feedback === 'unavailable') pwa.feedback = '';
	void inspect('status', true);
}

export function applyUpdate() {
	if (pwa.applying || !pwa.pending || !navigator.onLine) return;
	if (blocked()) { pwa.feedback = 'paused'; return; }
	pwa.applying = true;
	const next = registration?.waiting;
	if (!next && reloadNeeded) { reload(); return; }
	if (!next) {
		pwa.applying = false;
		pwa.feedback = 'error';
		return;
	}
	cancelReload = setTimeout(() => {
		pwa.applying = false;
		pwa.feedback = 'error';
	}, 12000);
	next.postMessage({ tot: 'activate' });
}

function bind(reg: ServiceWorkerRegistration) {
	if (registration === reg) return;
	registration?.removeEventListener('updatefound', watch);
	registration = reg;
	reg.addEventListener('updatefound', watch);
	watch();
	if (reg.active) void inspect('clean', true);
}

// A modal can move focus while Svelte is updating the DOM. Read focus after
// that render, and only observe the document while a notice is relevant.
export function trackEditing() {
	let alive = true;
	const read = () => {
		if (!alive) return;
		pwa.editing = Boolean(document.activeElement?.matches('input, textarea, select, [contenteditable]')) ||
			Boolean(document.querySelector('dialog[open]')) || blocked() === 'draft';
	};
	const edit = () => queueMicrotask(read);
	const observer = new MutationObserver(read);
	observer.observe(document.body, { subtree:true, attributes:true, attributeFilter:['open'], childList:true });
	for (const name of ['focusin','focusout','input']) document.addEventListener(name, edit);
	edit();
	return () => {
		alive = false;
		observer.disconnect();
		for (const name of ['focusin','focusout','input']) document.removeEventListener(name, edit);
	};
}

export function monitor() {
	if (dev || !('serviceWorker' in navigator)) return;
	const sw = navigator.serviceWorker;
	let alive = true;
	pwa.available = true;
	pwa.offline = !navigator.onLine;
	lastCheck = Date.now();
	let notice: ReturnType<typeof setTimeout> | undefined;
	try {
		if (sessionStorage.getItem(noticeKey)) {
			sessionStorage.removeItem(noticeKey);
			pwa.updated = true;
			notice = setTimeout(() => pwa.updated = false, 3500);
		}
	} catch { /* A blocked session store does not block updates. */ }
	const connect = (reg?: ServiceWorkerRegistration) => { if (alive && reg) bind(reg); };
	void sw.getRegistration().then(connect).catch(() => pwa.feedback = 'error');
	void sw.ready.then(connect);
	const resume = () => {
		const reconnect = pwa.offline && navigator.onLine;
		pwa.offline = !navigator.onLine;
		if (reconnect) lastCheck = 0;
		if (registration?.waiting) pwa.pending = true;
		void checkUpdate(false);
	};
	const interval = setInterval(resume, 30 * 60 * 1000);
	const events = ['online','offline','pageshow','focus'];
	sw.addEventListener('controllerchange', changed);
	for (const name of events) window.addEventListener(name, resume);
	document.addEventListener('visibilitychange', resume);
	return () => {
		alive = false;
		clearInterval(interval);
		clearTimeout(notice);
		clearTimeout(cancelReload);
		sw.removeEventListener('controllerchange', changed);
		registration?.removeEventListener('updatefound', watch);
		registration = undefined;
		for (const name of events) window.removeEventListener(name, resume);
		document.removeEventListener('visibilitychange', resume);
	};
}
