// Signed-in features: Convex sync and server-side AI. Everything here is optional; the app
// keeps working local-only when Convex or sign-in is not configured.

import type { ConvexClient } from 'convex/browser';
import { api } from '../../convex/_generated/api';
import { app, fresh, hasAccountStorage, persistSnapshot, type Saved } from './app.svelte.ts';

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
}>({ enabled: false, signedIn: false, email: null, client: null, sync: 'off', syncError: '', status: null });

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

function leaveAccount() {
	revision++;
	if (timer) clearTimeout(timer);
	cloud.signedIn = false;
	location.replace('/');
}

// Only signed-in tabs participate. Leave guest tabs and their drafts alone.
export function watchAccount(scope: string) {
	if (typeof BroadcastChannel === 'undefined') return;
	channel = new BroadcastChannel('pilih-prioritas:account');
	channel.onmessage = (event) => {
		if (event.data !== scope) leaveAccount();
	};
	channel.postMessage(scope);
	return () => {
		channel?.close();
		channel = undefined;
	};
}

export async function signOut() {
	try {
		const response = await fetch('/auth/logout', {
			method: 'POST',
			headers: { accept: 'application/json' },
			redirect: 'error'
		});
		if (response.status !== 204) return false;
	} catch {
		return false;
	}
	channel?.postMessage(null);
	leaveAccount();
	return true;
}
