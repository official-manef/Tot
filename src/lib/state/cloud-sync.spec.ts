import { afterEach, expect, test, vi } from 'vitest';

const local = vi.hoisted(() => ({ app: { updatedAt: 1 }, persistSnapshot: vi.fn() }));
vi.mock('./app.svelte.ts', () => ({ ...local, fresh: () => ({}), hasAccountStorage: () => true }));

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.resetModules();
});

test('a late cloud response cannot replace a new edit or unblock an update', async () => {
	vi.useFakeTimers();
	// The isolated runner loads TypeScript without compiling Svelte runes.
	vi.stubGlobal('$state', Object.assign((value: unknown) => value, { snapshot: structuredClone }));
	const { cloud, schedulePush } = await import('./cloud.svelte.ts');
	const first = Promise.withResolvers<{accepted:boolean;data:string;updatedAt:number}>();
	const mutation = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue({accepted:true});
	cloud.client = { mutation } as unknown as NonNullable<typeof cloud.client>;
	cloud.signedIn = true;
	schedulePush();
	expect(cloud.sync).toBe('syncing');
	await vi.advanceTimersByTimeAsync(2000);
	local.app.updatedAt = 2;
	schedulePush();
	first.resolve({ accepted:false, data:'{}', updatedAt:3 });
	await vi.advanceTimersByTimeAsync(1);
	expect(local.app.updatedAt).toBe(2);
	expect(cloud.sync).toBe('syncing');
	await vi.advanceTimersByTimeAsync(2000);
	expect(mutation).toHaveBeenCalledTimes(2);
	expect(cloud.sync).toBe('ok');
});
