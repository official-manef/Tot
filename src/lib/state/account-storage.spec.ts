import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.resetModules();
});

const GUEST = 'pilih-prioritas:v2';
const ACCOUNT_A = 'pilih-prioritas:v2:account-a';
const ACCOUNT_B = 'pilih-prioritas:v2:account-b';

async function start() {
	vi.stubGlobal('$state', Object.assign((value: unknown) => value, { snapshot: structuredClone }));
	const data = new Map<string, string>();
	const listeners = new Map<string, Set<(event: { key?: string | null; newValue?: string | null; persisted?: boolean }) => void>>();
	const add = (type: string, fn: (event: { key?: string | null; newValue?: string | null; persisted?: boolean }) => void) => {
		const set = listeners.get(type) ?? new Set();
		set.add(fn);
		listeners.set(type, set);
	};
	const remove = (type: string, fn: (event: { key?: string | null; newValue?: string | null; persisted?: boolean }) => void) => {
		listeners.get(type)?.delete(fn);
	};
	vi.stubGlobal('window', {
		addEventListener: add,
		removeEventListener: remove,
		dispatch(type: string, event: { key?: string | null; newValue?: string | null; persisted?: boolean } = {}) {
			for (const fn of listeners.get(type) ?? []) fn(event);
		}
	});
	vi.stubGlobal('document', {
		visibilityState: 'visible',
		addEventListener() {},
		removeEventListener() {}
	});
	vi.stubGlobal('navigator', { onLine: true });
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => data.set(key, value),
		removeItem: (key: string) => data.delete(key)
	});
	const state = await import('./app.svelte.ts');
	const { cloud, pullOrPush } = await import('./cloud.svelte.ts');
	const mutation = vi.fn().mockResolvedValue({ accepted: true });
	cloud.client = { query: async () => null, mutation } as unknown as NonNullable<typeof cloud.client>;
	cloud.signedIn = true;
	return { ...state, data, mutation, pullOrPush, listeners };
}

function snapshot(title: string, extra: Record<string, unknown> = {}) {
	return JSON.stringify({ version: 2, items: [{ id: title, title, tags: [], active: true }], updatedAt: 50, ...extra });
}

test('unowned snapshots never sync and switching accounts retains separate offline edits', async () => {
	const { data, selectStorage, pullOrPush, app, save, mutation } = await start();
	const legacy = JSON.stringify({ version: 2, items: [{ title: 'Guest' }], updatedAt: 50 });
	data.set('pilih-prioritas:v2', legacy);
	selectStorage(null);
	expect(app.items[0].title).toBe('Guest');
	await pullOrPush();
	expect(mutation).not.toHaveBeenCalled();

	selectStorage('account-a');
	expect(app.items).toEqual([]);
	app.items = [{ id: 'one', title: 'Private A', tags: [], active: true }];
	save();
	await pullOrPush();
	expect(JSON.parse(mutation.mock.calls[0][1].data).items[0].title).toBe('Private A');

	selectStorage('account-b');
	expect(app.items).toEqual([]);
	await pullOrPush();
	expect(mutation).toHaveBeenCalledTimes(1);
	app.items = [{ id: 'two', title: 'Private B', tags: [], active: true }];
	save();
	await pullOrPush();
	expect(JSON.parse(mutation.mock.calls[1][1].data).items[0].title).toBe('Private B');
	selectStorage('account-a');
	expect(app.items[0].title).toBe('Private A');
	selectStorage(null);
	expect(data.get('pilih-prioritas:v2')).toBe(legacy);
	expect(app.items[0].title).toBe('Guest');
});

test('reset clears reward flags and pending reviews without granting legacy replays', async () => {
	const { app, resetAll } = await start();
	Object.assign(app, { rewardedAnswers: 3, rankingRewarded: true, pendingPair: true });
	resetAll();
	expect(app.rewardedAnswers).toBeUndefined();
	expect(app.rankingRewarded).toBe(false);
	expect(app.pendingPair).toBe(false);
	expect(app.resetAt).toBeGreaterThan(0);
});

test('only a confirmed logout cancels pending sync and tells other tabs to leave', async () => {
	vi.useFakeTimers();
	const { selectStorage, mutation } = await start();
	const { cloud, schedulePush, signOut, watchAccount } = await import('./cloud.svelte.ts');
	const replace = vi.fn();
	const fetch = vi.fn()
		.mockResolvedValueOnce({ status: 500 })
		.mockRejectedValueOnce(new Error('offline'))
		.mockResolvedValueOnce({ status: 204 });
	const postMessage = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('fetch', fetch);
	vi.stubGlobal('BroadcastChannel', class {
		postMessage = postMessage;
		close() {}
	});
	selectStorage('account-a');
	const close = watchAccount('account-a');
	schedulePush();
	expect(await signOut()).toBe(false);
	expect(await signOut()).toBe(false);
	expect(cloud.signedIn).toBe(true);
	expect(postMessage.mock.calls).toEqual([['account-a']]);
	expect(replace).not.toHaveBeenCalled();
	expect(await signOut()).toBe(true);
	expect(cloud.signedIn).toBe(false);
	expect(postMessage).toHaveBeenLastCalledWith(null);
	expect(replace).toHaveBeenCalledWith('/');
	await vi.advanceTimersByTimeAsync(2100);
	expect(mutation).not.toHaveBeenCalled();
	close?.();
});

test.each([null, 'account-b'])('a session change in another tab invalidates account A (%s)', async (next) => {
	await start();
	const { cloud, watchAccount } = await import('./cloud.svelte.ts');
	const replace = vi.fn();
	const channel = { onmessage: (_event: { data: string | null }) => {}, postMessage: vi.fn(), close: vi.fn() };
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('BroadcastChannel', vi.fn(function () { return channel; }));
	const close = watchAccount('account-a');
	channel.onmessage({ data: 'account-a' });
	expect(cloud.signedIn).toBe(true);
	channel.onmessage({ data: next });
	expect(cloud.signedIn).toBe(false);
	expect(replace).toHaveBeenCalledWith('/');
	close?.();
	expect(channel.close).toHaveBeenCalledOnce();
});

test('default logout 204 keeps guest and every account key', async () => {
	const { data, selectStorage, currentStorageKey } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(GUEST, snapshot('Guest'));
	data.set(ACCOUNT_A, snapshot('Private A'));
	data.set(ACCOUNT_B, snapshot('Private B'));
	vi.stubGlobal('location', { replace: vi.fn() });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204 }));
	vi.stubGlobal('BroadcastChannel', class {
		postMessage() {}
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = 'ok';
	const close = watchAccount('account-a');
	expect(currentStorageKey()).toBe(ACCOUNT_A);
	expect(await signOut()).toBe(true);
	expect(data.get(GUEST)).toBe(snapshot('Guest'));
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(data.get(ACCOUNT_B)).toBe(snapshot('Private B'));
	close?.();
});

test('opt-in logout 204 with sync ok deletes only the current scoped key', async () => {
	const { app, data, selectStorage, forgetCurrentAccountStorage, persistSnapshot } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(GUEST, snapshot('Guest'));
	data.set(ACCOUNT_A, snapshot('Private A'));
	data.set(ACCOUNT_B, snapshot('Private B'));
	vi.stubGlobal('location', { replace: vi.fn() });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204 }));
	const postMessage = vi.fn();
	vi.stubGlobal('BroadcastChannel', class {
		postMessage = postMessage;
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = 'ok';
	const close = watchAccount('account-a');
	expect(forgetCurrentAccountStorage()).toBe(true);
	expect(data.has(ACCOUNT_A)).toBe(false);
	// Late persist after forget must not recreate the deleted account key.
	app.items = [{ id: 'late', title: 'Late write', tags: [], active: true }];
	expect(persistSnapshot()).toBe(false);
	expect(data.has(ACCOUNT_A)).toBe(false);

	data.set(ACCOUNT_A, snapshot('Private A'));
	selectStorage('account-a');
	expect(await signOut({ forgetLocal: true })).toBe(true);
	expect(data.has(ACCOUNT_A)).toBe(false);
	expect(data.get(GUEST)).toBe(snapshot('Guest'));
	expect(data.get(ACCOUNT_B)).toBe(snapshot('Private B'));
	expect(postMessage).toHaveBeenLastCalledWith(null);
	close?.();
});

test.each(['syncing', 'error', 'off'] as const)('opt-in logout is blocked when sync is %s', async (sync) => {
	const { data, selectStorage, storage } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(GUEST, snapshot('Guest'));
	data.set(ACCOUNT_A, snapshot('Private A'));
	vi.stubGlobal('location', { replace: vi.fn() });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204 }));
	vi.stubGlobal('BroadcastChannel', class {
		postMessage() {}
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = sync;
	storage.failed = false;
	const close = watchAccount('account-a');
	expect(await signOut({ forgetLocal: true })).toBe(true);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(data.get(GUEST)).toBe(snapshot('Guest'));
	close?.();
});

test('opt-in logout is blocked when local storage failed', async () => {
	const { data, selectStorage, storage } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(ACCOUNT_A, snapshot('Private A'));
	vi.stubGlobal('location', { replace: vi.fn() });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204 }));
	vi.stubGlobal('BroadcastChannel', class {
		postMessage() {}
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = 'ok';
	storage.failed = true;
	const close = watchAccount('account-a');
	expect(await signOut({ forgetLocal: true })).toBe(true);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	close?.();
});

test.each([
	['500', { status: 500 }],
	['503', { status: 503 }],
	['303', { status: 303 }]
] as const)('ambiguous logout %s deletes nothing and stays signed in', async (_label, response) => {
	const { data, selectStorage } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(GUEST, snapshot('Guest'));
	data.set(ACCOUNT_A, snapshot('Private A'));
	const replace = vi.fn();
	const postMessage = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
	vi.stubGlobal('BroadcastChannel', class {
		postMessage = postMessage;
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = 'ok';
	const close = watchAccount('account-a');
	expect(await signOut({ forgetLocal: true })).toBe(false);
	expect(cloud.signedIn).toBe(true);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(data.get(GUEST)).toBe(snapshot('Guest'));
	expect(postMessage.mock.calls).toEqual([['account-a']]);
	expect(replace).not.toHaveBeenCalled();
	close?.();
});

test.each(['offline throw', 'abort'] as const)('failed logout %s deletes nothing and stays signed in', async (kind) => {
	const { data, selectStorage } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(ACCOUNT_A, snapshot('Private A'));
	const replace = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal(
		'fetch',
		vi.fn().mockRejectedValue(kind === 'abort' ? new DOMException('aborted', 'AbortError') : new Error('offline'))
	);
	vi.stubGlobal('BroadcastChannel', class {
		postMessage() {}
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = 'ok';
	const close = watchAccount('account-a');
	expect(await signOut({ forgetLocal: true })).toBe(false);
	expect(cloud.signedIn).toBe(true);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(replace).not.toHaveBeenCalled();
	close?.();
});

test('stale logout 409 deletes nothing and does not broadcast null', async () => {
	const { data, selectStorage } = await start();
	const { cloud, signOut, watchAccount } = await import('./cloud.svelte.ts');
	data.set(GUEST, snapshot('Guest'));
	data.set(ACCOUNT_A, snapshot('Private A'));
	data.set(ACCOUNT_B, snapshot('Private B'));
	const replace = vi.fn();
	const postMessage = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 409 }));
	vi.stubGlobal('BroadcastChannel', class {
		postMessage = postMessage;
		close() {}
	});
	selectStorage('account-a');
	cloud.sync = 'ok';
	const close = watchAccount('account-a');
	expect(await signOut({ forgetLocal: true })).toBe(true);
	expect(cloud.signedIn).toBe(false);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(data.get(ACCOUNT_B)).toBe(snapshot('Private B'));
	expect(data.get(GUEST)).toBe(snapshot('Guest'));
	expect(postMessage.mock.calls).toEqual([['account-a']]);
	expect(replace).toHaveBeenCalledWith('/');
	close?.();
});

test('recheckSession accepts a valid token and leaves on a confirmed null token without deleting storage', async () => {
	const { data, selectStorage } = await start();
	const { cloud, recheckSession, watchAccount } = await import('./cloud.svelte.ts');
	data.set(ACCOUNT_A, snapshot('Private A'));
	const replace = vi.fn();
	const postMessage = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('BroadcastChannel', class {
		postMessage = postMessage;
		close() {}
	});
	selectStorage('account-a');
	const close = watchAccount('account-a', Date.now() + 60_000);
	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ idToken: 'live-token' }) })
	);
	expect(await recheckSession({ force: true })).toBe('ok');
	expect(cloud.recheck).toBe('ok');
	expect(replace).not.toHaveBeenCalled();

	vi.stubGlobal(
		'fetch',
		vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ idToken: null }) })
	);
	expect(await recheckSession({ force: true })).toBe('stale');
	expect(cloud.signedIn).toBe(false);
	expect(data.has(ACCOUNT_A)).toBe(true);
	expect(JSON.parse(data.get(ACCOUNT_A)!).items[0].title).toBe('Private A');
	expect(postMessage.mock.calls).toEqual([['account-a']]);
	expect(replace).toHaveBeenCalledWith('/');
	close?.();
});

test.each(['503', 'network'] as const)('recheckSession %s fails without reload or delete', async (kind) => {
	const { data, selectStorage } = await start();
	const { cloud, recheckSession, watchAccount } = await import('./cloud.svelte.ts');
	data.set(ACCOUNT_A, snapshot('Private A'));
	const replace = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('BroadcastChannel', class {
		postMessage() {}
		close() {}
	});
	selectStorage('account-a');
	const close = watchAccount('account-a');
	vi.stubGlobal(
		'fetch',
		kind === '503'
			? vi.fn().mockResolvedValue({ status: 503, ok: false })
			: vi.fn().mockRejectedValue(new Error('offline'))
	);
	expect(await recheckSession({ force: true })).toBe('failed');
	expect(cloud.recheck).toBe('failed');
	expect(cloud.masked).toBe(true);
	expect(cloud.signedIn).toBe(true);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(replace).not.toHaveBeenCalled();
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ idToken: 'recovered-jwt' }) }));
	expect(await recheckSession({ force: true })).toBe('ok');
	expect(cloud.masked).toBe(false);
	close?.();
});

test('offline recheck fails only after the session expiry and never reloads or deletes', async () => {
	const { data, selectStorage } = await start();
	const { cloud, recheckSession, watchAccount } = await import('./cloud.svelte.ts');
	data.set(ACCOUNT_A, snapshot('Private A'));
	const replace = vi.fn();
	vi.stubGlobal('location', { replace });
	vi.stubGlobal('navigator', { onLine: false });
	vi.stubGlobal('BroadcastChannel', class {
		postMessage() {}
		close() {}
	});
	selectStorage('account-a');
	const closeLive = watchAccount('account-a', Date.now() + 60_000);
	expect(await recheckSession({ force: true })).toBe('ok');
	expect(cloud.signedIn).toBe(true);
	closeLive?.();

	const closeExpired = watchAccount('account-a', Date.now() - 1);
	expect(await recheckSession({ force: true })).toBe('failed');
	expect(cloud.recheck).toBe('failed');
	expect(cloud.signedIn).toBe(true);
	expect(data.get(ACCOUNT_A)).toBe(snapshot('Private A'));
	expect(replace).not.toHaveBeenCalled();
	closeExpired?.();
});

test('guest multi-tab reset propagates, stale persist cannot restore tasks, ordinary edits keep drafts', async () => {
	const { data, selectStorage, app, save, persistSnapshot, resetAll, watchGuestReset } = await start();
	selectStorage(null);
	app.items = [{ id: 'one', title: 'Tab 1 draft', tags: [], active: true }];
	save();
	const stop = watchGuestReset();

	app.items = [{ id: 'draft', title: 'Unsaved tab 1 draft', tags: [], active: true }];
	const ordinary = JSON.stringify({
		version: 2,
		items: [{ id: 'two', title: 'Tab 2 edit', tags: [], active: true }],
		updatedAt: 80
	});
	data.set(GUEST, ordinary);
	(window as unknown as { dispatch: (type: string, event: { key: string; newValue: string }) => void }).dispatch(
		'storage',
		{ key: GUEST, newValue: ordinary }
	);
	expect(app.items[0].title).toBe('Unsaved tab 1 draft');

	resetAll();
	const resetRaw = data.get(GUEST)!;
	expect(JSON.parse(resetRaw).resetAt).toBeGreaterThan(0);
	expect(JSON.parse(resetRaw).items).toEqual([]);

	selectStorage(null);
	app.items = [{ id: 'live', title: 'Visible guest task', tags: [], active: true }];
	save();
	const staleResetAt = (JSON.parse(data.get(GUEST)!).resetAt ?? 0) + 9;
	data.set(GUEST, JSON.stringify({ version: 2, stage: 'mulai', items: [], resetAt: staleResetAt }));
	app.items = [{ id: 'stale', title: 'Stale pre-reset task', tags: [], active: true }];
	persistSnapshot();
	expect(app.items).toEqual([]);
	expect(JSON.parse(data.get(GUEST)!).items).toEqual([]);
	expect(JSON.parse(data.get(GUEST)!).resetAt).toBe(staleResetAt);

	selectStorage(null);
	app.items = [{ id: 'live', title: 'Visible guest task', tags: [], active: true }];
	save();
	const laterReset = JSON.stringify({
		version: 2,
		stage: 'mulai',
		items: [],
		resetAt: (JSON.parse(data.get(GUEST)!).resetAt ?? 0) + 5
	});
	data.set(GUEST, laterReset);
	(window as unknown as { dispatch: (type: string, event: { key: string; newValue: string }) => void }).dispatch(
		'storage',
		{ key: GUEST, newValue: laterReset }
	);
	expect(app.items).toEqual([]);
	expect(app.resetAt).toBe(JSON.parse(laterReset).resetAt);
	stop?.();
});

test('restoreSnapshot returns false when a newer cross-tab reset already happened', async () => {
	const { data, selectStorage, restoreSnapshot, app, save } = await start();
	selectStorage(null);
	app.items = [{ id: 'a', title: 'Initial', tags: [], active: true }];
	save();
	data.set(GUEST, JSON.stringify({ version: 2, stage: 'mulai', items: [], resetAt: Date.now() + 5000 }));
	expect(restoreSnapshot({ version: 2, items: [{ id: 'b', title: 'Restored', tags: [], active: true }] })).toBe(false);
	expect(app.items).toEqual([]);
});

test('signed-in account without Convex can opt in to local cleanup on confirmed 204', async () => {
	const { data, selectStorage } = await start();
	const { cloud, signOut, unsyncedLocalRisk, setAccountScope } = await import('./cloud.svelte.ts');
	cloud.enabled = false;
	cloud.client = null;
	cloud.sync = 'off';
	data.set(GUEST, snapshot('Guest'));
	data.set(ACCOUNT_A, snapshot('Private A'));
	vi.stubGlobal('location', { replace: vi.fn() });
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ status: 204 }));
	selectStorage('account-a');
	setAccountScope('account-a');
	expect(unsyncedLocalRisk()).toBe(false);
	expect(await signOut({ forgetLocal: true })).toBe(true);
	expect(data.has(ACCOUNT_A)).toBe(false);
	expect(data.get(GUEST)).toBe(snapshot('Guest'));
});

test('recheckSession and signOut fail closed when activeScope is unset', async () => {
	await start();
	const { cloud, recheckSession, signOut } = await import('./cloud.svelte.ts');
	const fetch = vi.fn();
	vi.stubGlobal('fetch', fetch);
	expect(await recheckSession({ force: true })).toBe('failed');
	expect(cloud.recheck).toBe('failed');
	expect(await signOut({ forgetLocal: true })).toBe(false);
	expect(fetch).not.toHaveBeenCalled();
});
