import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.resetModules();
});

async function start() {
	vi.stubGlobal('$state', Object.assign((value: unknown) => value, { snapshot: structuredClone }));
	const data = new Map<string, string>();
	vi.stubGlobal('window', {});
	vi.stubGlobal('localStorage', {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => data.set(key, value)
	});
	const state = await import('./app.svelte.ts');
	const { cloud, pullOrPush } = await import('./cloud.svelte.ts');
	const mutation = vi.fn().mockResolvedValue({ accepted: true });
	cloud.client = { query: async () => null, mutation } as unknown as NonNullable<typeof cloud.client>;
	cloud.signedIn = true;
	return { ...state, data, mutation, pullOrPush };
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
