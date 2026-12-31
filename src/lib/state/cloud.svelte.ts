// Signed-in features: Convex sync and server-side AI. Everything here is optional; the app
// keeps working local-only when Convex or sign-in is not configured.

import type { ConvexClient } from 'convex/browser';
import { api } from '../../convex/_generated/api';
import {
	app,
	forgetCurrentAccountStorage,
	fresh,
	hasAccountStorage,
	persistSnapshot,
	storage,
	type Saved
} from './app.svelte.ts';

export interface AiStatus {
	defaultReady: boolean;
	defaultModel: string | null;
	defaultUsed: number;
	defaultLimit: number;
	byokReady: boolean;
	byok: { provider: string; model: string; last4: string; updatedAt: number } | null;
	byokUsed: number;
	byokLimit: number;
}

export const cloud = $state<{
	enabled: boolean;
	signedIn: boolean;
	email: string | null;
	client: ConvexClient | null;
	sync: 'off' | 'syncing' | 'ok' | 'error';
	syncError: string;
	status: AiStatus | null;
	recheck: 'idle' | 'checking' | 'ok' | 'failed';
	masked: boolean;
	sessionExpiresAt: number | null;
}>({
	enabled: false,
	signedIn: false,
	email: null,
	client: null,
	sync: 'off',
	syncError: '',
	status: null,
	recheck: 'idle',
	masked: false,
	sessionExpiresAt: null
});

function message(e: unknown): string {
	const data = (e as { data?: unknown })?.data;
	if (typeof data === 'string') return data;
	return e instanceof Error ? e.message.replace(/^\[CONVEX[^\]]*\]\s*/, '').split('\n')[0] : String(e);
}

export async function refreshStatus() {
	if (!cloud.client || !cloud.signedIn) return;
	try {
		cloud.status = (await cloud.client.query(api.ai.status, {})) as AiStatus;
	} catch {
		cloud.status = null;
	}
}

/** First sync after sign-in: the newer of local and cloud wins. */
let revision = 0;
export async function pullOrPush() {
	const started = revision;
	if (!cloud.client || !cloud.signedIn || !hasAccountStorage()) return;
	cloud.sync = 'syncing';
	try {
		const remote = await cloud.client.query(api.sync.get, {});
		if (started !== revision) return;
		if (remote && remote.updatedAt > (app.updatedAt ?? 0)) {
			const parsed = JSON.parse(remote.data) as Saved;
			Object.assign(app, { ...fresh(), ...parsed, updatedAt: remote.updatedAt });
			persistSnapshot();
		} else if (app.updatedAt !== undefined) {
			return await push();
		}
		cloud.sync = 'ok';
	} catch (e) {
		if (started !== revision) return;
		cloud.sync = 'error';
		cloud.syncError = message(e);
	}
}

let timer: ReturnType<typeof setTimeout> | null = null;
export function schedulePush() {
	if (!cloud.client || !cloud.signedIn || !hasAccountStorage()) return;
	revision++;
	cloud.sync = 'syncing';
	if (timer) clearTimeout(timer);
	timer = setTimeout(() => void push(), 2000);
}

async function push() {
	const started = revision;
	if (!cloud.client || !cloud.signedIn || !hasAccountStorage()) return;
	try {
		const snap = $state.snapshot(app);
		const res = await cloud.client.mutation(api.sync.put, {
			data: JSON.stringify(snap),
			updatedAt: snap.updatedAt ?? Date.now()
		});
		if (started !== revision) return;
		if (!res.accepted && res.data) {
			Object.assign(app, { ...fresh(), ...(JSON.parse(res.data) as Saved), updatedAt: res.updatedAt });
			persistSnapshot();
		}
		cloud.sync = 'ok';
	} catch (e) {
		if (started !== revision) return;
		cloud.sync = 'error';
		cloud.syncError = message(e);
	}
}

export async function aiRun<T>(task: 'split' | 'grill' | 'coach', mode: 'default' | 'byok', input: object): Promise<T> {
	if (!cloud.client || !cloud.signedIn) throw new Error('Masuk dengan Google dulu untuk memakai AI.');
	try {
		const out = (await cloud.client.action(api.ai.run, { task, mode, input })) as T;
		void refreshStatus();
		return out;
	} catch (e) {
		void refreshStatus();
		throw new Error(message(e));
	}
}

export async function saveKey(provider: string, model: string, key: string) {
	if (!cloud.client) throw new Error('Belum tersambung.');
	try {
		await cloud.client.action(api.byok.save, {
			provider: provider as 'openai' | 'anthropic' | 'google' | 'openrouter' | 'ollama',
			model,
			key
		});
	} catch (e) {
		throw new Error(message(e));
	} finally {
		await refreshStatus();
	}
}

export async function removeKey() {
	if (!cloud.client) return;
	await cloud.client.mutation(api.byok.remove, {});
	await refreshStatus();
}

let channel: BroadcastChannel | undefined;
let activeScope: string | null = null;
let recheckTimer: ReturnType<typeof setTimeout> | null = null;
let expiryTimer: ReturnType<typeof setTimeout> | null = null;
let recheckInFlight: Promise<'ok' | 'stale' | 'failed'> | null = null;
let stopWatch: (() => void) | null = null;

export function setAccountScope(scope: string | null, expiresAt?: number | null) {
	activeScope = scope;
	cloud.sessionExpiresAt = scope ? (expiresAt ?? null) : null;
}

function leaveAccount() {
	revision++;
	if (timer) clearTimeout(timer);
	activeScope = null;
	cloud.sessionExpiresAt = null;
	cloud.masked = false;
	cloud.signedIn = false;
	location.replace('/');
}

export function exitStaleSession() {
	persistSnapshot();
	leaveAccount();
}

export function unsyncedLocalRisk(): boolean {
	if (storage.failed) return true;
	if (!cloud.enabled && !cloud.client) return false;
	return cloud.sync === 'syncing' || cloud.sync === 'error' || cloud.sync === 'off';
}

function cancelPendingSync() {
	if (timer) {
		clearTimeout(timer);
		timer = null;
	}
	revision++;
}

async function runRecheck(): Promise<'ok' | 'stale' | 'failed'> {
	if (!cloud.signedIn) return 'ok';
	if (!activeScope) {
		cloud.recheck = 'failed';
		cloud.masked = true;
		return 'failed';
	}
	if (typeof navigator !== 'undefined' && !navigator.onLine) {
		if (cloud.sessionExpiresAt && Date.now() >= cloud.sessionExpiresAt) {
			cloud.recheck = 'failed';
			cloud.masked = true;
			return 'failed';
		}
		cloud.recheck = 'ok';
		cloud.masked = false;
		return 'ok';
	}
	cloud.recheck = 'checking';
	try {
		const response = await fetch('/auth/token', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ scope: activeScope, forceRefreshToken: false }),
			signal: AbortSignal.timeout(10_000)
		});
		if (response.status === 200) {
			const data: unknown = await response.json();
			const idToken =
				data && typeof data === 'object' && 'idToken' in data ? (data as { idToken: unknown }).idToken : undefined;
			if (typeof idToken === 'string') {
				cloud.recheck = 'ok';
				cloud.masked = false;
				return 'ok';
			}
			if (idToken === null) {
				exitStaleSession();
				return 'stale';
			}
		}
		cloud.recheck = 'failed';
		cloud.masked = true;
		return 'failed';
	} catch {
		cloud.recheck = 'failed';
		cloud.masked = true;
		return 'failed';
	}
}

export async function recheckSession(opts?: { force?: boolean }): Promise<'ok' | 'stale' | 'failed'> {
	if (!cloud.signedIn) return 'ok';
	if (!activeScope) {
		cloud.recheck = 'failed';
		cloud.masked = true;
		return 'failed';
	}
	if (opts?.force && recheckTimer) {
		clearTimeout(recheckTimer);
		recheckTimer = null;
	}
	if (recheckInFlight && !opts?.force) return recheckInFlight;
	if (recheckInFlight && opts?.force) {
		await recheckInFlight;
		if (!cloud.signedIn) return 'stale';
		if (!activeScope) {
			cloud.recheck = 'failed';
			cloud.masked = true;
			return 'failed';
		}
	}
	recheckInFlight = runRecheck().finally(() => {
		recheckInFlight = null;
	});
	return recheckInFlight;
}

function scheduleRecheck() {
	if (recheckTimer) clearTimeout(recheckTimer);
	recheckTimer = setTimeout(() => {
		recheckTimer = null;
		void recheckSession();
	}, 120);
}

function canListen(target: { addEventListener?: unknown } | undefined | null) {
	return Boolean(target && typeof target.addEventListener === 'function');
}

// Only signed-in tabs participate. Leave guest tabs and their drafts alone.
export function watchAccount(scope: string, expiresAt?: number | null) {
	stopWatch?.();
	activeScope = scope;
	cloud.sessionExpiresAt = expiresAt ?? null;

	if (typeof BroadcastChannel !== 'undefined') {
		channel = new BroadcastChannel('pilih-prioritas:account');
		channel.onmessage = (event) => {
			if (event.data !== scope) leaveAccount();
		};
		channel.postMessage(scope);
	}

	const onVisible = () => {
		if (typeof document !== 'undefined' && document.visibilityState === 'visible') scheduleRecheck();
	};
	const onPageShow = (event: Event) => {
		const persisted = 'persisted' in event && Boolean((event as PageTransitionEvent).persisted);
		if (persisted || (typeof document !== 'undefined' && document.visibilityState === 'visible')) scheduleRecheck();
	};
	const onFocus = () => scheduleRecheck();
	const onOnline = () => scheduleRecheck();

	if (typeof document !== 'undefined' && canListen(document)) {
		document.addEventListener('visibilitychange', onVisible);
	}
	if (typeof window !== 'undefined' && canListen(window)) {
		window.addEventListener('pageshow', onPageShow);
		window.addEventListener('focus', onFocus);
		window.addEventListener('online', onOnline);
	}

	if (expiryTimer) clearTimeout(expiryTimer);
	expiryTimer = null;
	if (typeof expiresAt === 'number' && expiresAt > Date.now()) {
		expiryTimer = setTimeout(() => {
			expiryTimer = null;
			void recheckSession({ force: true });
		}, expiresAt - Date.now());
	}

	stopWatch = () => {
		if (recheckTimer) {
			clearTimeout(recheckTimer);
			recheckTimer = null;
		}
		if (expiryTimer) {
			clearTimeout(expiryTimer);
			expiryTimer = null;
		}
		if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
			document.removeEventListener('visibilitychange', onVisible);
		}
		if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
			window.removeEventListener('pageshow', onPageShow);
			window.removeEventListener('focus', onFocus);
			window.removeEventListener('online', onOnline);
		}
		channel?.close();
		channel = undefined;
		activeScope = null;
		cloud.sessionExpiresAt = null;
		stopWatch = null;
	};
	return stopWatch;
}

export async function signOut(opts?: { forgetLocal?: boolean }): Promise<boolean> {
	if (!activeScope) return false;
	try {
		const response = await fetch('/auth/logout', {
			method: 'POST',
			headers: { accept: 'application/json', 'content-type': 'application/json' },
			redirect: 'error',
			body: JSON.stringify({ scope: activeScope })
		});
		if (response.status === 204) {
			cancelPendingSync();
			if (Boolean(opts?.forgetLocal) && hasAccountStorage() && !unsyncedLocalRisk()) {
				forgetCurrentAccountStorage();
			}
			channel?.postMessage(null);
			leaveAccount();
			return true;
		}
		if (response.status === 409) {
			leaveAccount();
			return true;
		}
		return false;
	} catch {
		return false;
	}
}
