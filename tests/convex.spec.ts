import { convexTest } from 'convex-test';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import schema from '../src/convex/schema';
import { api } from '../src/convex/_generated/api';

const modules = import.meta.glob('../src/convex/**/*.*s');
const who = (subject: string) => ({
	issuer: 'https://accounts.google.com',
	subject,
	tokenIdentifier: `https://accounts.google.com|${subject}`
});
const state = (n: number) => JSON.stringify({ version: 2, items: [{ id: String(n) }] });

beforeEach(() => {
	vi.stubEnv('OLLAMA_API_KEY', 'sk-test-ollama-SECRET1234');
	vi.stubEnv('OLLAMA_MODEL', 'test-model');
	vi.stubEnv('BYOK_ENCRYPTION_KEY', Buffer.alloc(32, 7).toString('base64url'));
	vi.stubEnv('AI_USER_DAILY', '3');
	vi.stubEnv('AI_USER_PER_MINUTE', '10');
	vi.stubEnv('AI_GLOBAL_DAILY', '4');
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

function mockModel(content: string, seen: { url?: string; auth?: string; body?: string }[] = []) {
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			const h = init.headers as Record<string, string>;
			seen.push({ url, auth: h.authorization ?? h['x-api-key'], body: String(init.body) });
			return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
		})
	);
	return seen;
}

test('sync requires sign-in and isolates owners', async () => {
	const t = convexTest(schema, modules);
	await expect(t.query(api.sync.get, {})).rejects.toThrow('Sign in');
	const a = t.withIdentity(who('alice'));
	const b = t.withIdentity(who('bob'));
	await a.mutation(api.sync.put, { data: state(1), updatedAt: 1000 });
	expect(await b.query(api.sync.get, {})).toBeNull();
	expect((await a.query(api.sync.get, {}))?.data).toBe(state(1));
});

test('sync keeps the newer copy and rejects bad data', async () => {
	const t = convexTest(schema, modules);
	const a = t.withIdentity(who('alice'));
	await a.mutation(api.sync.put, { data: state(2), updatedAt: 2000 });
	const stale = await a.mutation(api.sync.put, { data: state(1), updatedAt: 1000 });
	expect(stale.accepted).toBe(false);
	expect(stale.data).toBe(state(2));
	await expect(a.mutation(api.sync.put, { data: '{"version":1}', updatedAt: 3000 })).rejects.toThrow('Format');
	await expect(a.mutation(api.sync.put, { data: 'x'.repeat(400_001), updatedAt: 3000 })).rejects.toThrow('besar');
});

test('default AI: fixed tasks only, shaped output, server key never returned', async () => {
	const t = convexTest(schema, modules);
	const a = t.withIdentity(who('alice'));
	const seen = mockModel('{"parts":["Tulis kerangka","Kirim draf"]}');
	const out = await a.action(api.ai.run, { task: 'split', mode: 'default', input: { title: 'Proposal' } });
	expect(out).toEqual({ parts: ['Tulis kerangka', 'Kirim draf'] });
	expect(seen[0].url).toBe('https://ollama.com/v1/chat/completions');
	expect(seen[0].auth).toBe('Bearer sk-test-ollama-SECRET1234');
	expect(JSON.stringify(out)).not.toContain('SECRET');
	const s = await a.query(api.ai.status, {});
	expect(JSON.stringify(s)).not.toContain('SECRET');
	expect(s.defaultUsed).toBe(1);
	await expect(t.action(api.ai.run, { task: 'split', mode: 'default', input: { title: 'x' } })).rejects.toThrow('Sign in');
	// @ts-expect-error: free-form tasks are not accepted
	await expect(a.action(api.ai.run, { task: 'chat', mode: 'default', input: {} })).rejects.toThrow();
});

test('default AI enforces per-user and global daily limits', async () => {
	const t = convexTest(schema, modules);
	mockModel('{"text":"Ayo mulai."}');
	const a = t.withIdentity(who('alice'));
	const b = t.withIdentity(who('bob'));
	for (let i = 0; i < 3; i++) await a.action(api.ai.run, { task: 'coach', mode: 'default', input: {} });
	await expect(a.action(api.ai.run, { task: 'coach', mode: 'default', input: {} })).rejects.toThrow('habis');
	await b.action(api.ai.run, { task: 'coach', mode: 'default', input: {} });
	await expect(b.action(api.ai.run, { task: 'coach', mode: 'default', input: {} })).rejects.toThrow('batas harian aplikasi');
});

test('per-minute limit blocks bursts', async () => {
	vi.stubEnv('AI_USER_PER_MINUTE', '1');
	const t = convexTest(schema, modules);
	mockModel('{"text":"Ok."}');
	const a = t.withIdentity(who('alice'));
	await a.action(api.ai.run, { task: 'coach', mode: 'default', input: {} });
	await expect(a.action(api.ai.run, { task: 'coach', mode: 'default', input: {} })).rejects.toThrow('Terlalu cepat');
});

test('BYOK keys are encrypted, owner-bound, used server-side and never returned', async () => {
	const t = convexTest(schema, modules);
	const a = t.withIdentity(who('alice'));
	const saved = await a.action(api.byok.save, { provider: 'openai', model: 'my-model', key: 'sk-user-PLAINTEXT-9876' });
	expect(saved).toEqual({ provider: 'openai', model: 'my-model', last4: '9876' });
	const rows = await t.run((ctx) => ctx.db.query('byokKeys').collect());
	expect(rows).toHaveLength(1);
	expect(JSON.stringify(rows)).not.toContain('PLAINTEXT');
	const s = await a.query(api.ai.status, {});
	expect(s.byok).toMatchObject({ provider: 'openai', last4: '9876' });
	expect(JSON.stringify(s)).not.toContain('PLAINTEXT');
	const seen = mockModel('{"text":"Gas."}');
	await a.action(api.ai.run, { task: 'coach', mode: 'byok', input: {} });
	expect(seen[0].url).toBe('https://api.openai.com/v1/chat/completions');
	expect(seen[0].auth).toBe('Bearer sk-user-PLAINTEXT-9876');
	// Another account cannot use or read it.
	const b = t.withIdentity(who('bob'));
	await expect(b.action(api.ai.run, { task: 'coach', mode: 'byok', input: {} })).rejects.toThrow('Simpan kunci');
	// A ciphertext moved to another owner fails authentication (AAD binds owner).
	await t.run(async (ctx) => {
		const r = (await ctx.db.query('byokKeys').first())!;
		await ctx.db.patch(r._id, { owner: 'https://accounts.google.com|bob' });
	});
	await expect(b.action(api.ai.run, { task: 'coach', mode: 'byok', input: {} })).rejects.toThrow();
	await a.mutation(api.byok.remove, {});
});

test('provider errors are redacted', async () => {
	const t = convexTest(schema, modules);
	vi.stubGlobal(
		'fetch',
		vi.fn(async () => new Response(JSON.stringify({ error: { message: 'bad key sk-test-ollama-SECRET1234' } }), { status: 401 }))
	);
	const a = t.withIdentity(who('alice'));
	const err = await a.action(api.ai.run, { task: 'coach', mode: 'default', input: {} }).catch((e) => e);
	expect(String(err?.data ?? err)).not.toContain('SECRET1234');
});

test('BYOK refuses to store when the server has no encryption key', async () => {
	vi.stubEnv('BYOK_ENCRYPTION_KEY', '');
	const t = convexTest(schema, modules);
	const a = t.withIdentity(who('alice'));
	await expect(a.action(api.byok.save, { provider: 'openai', model: 'm', key: 'sk-abcdefgh' })).rejects.toThrow('BYOK');
	expect(await t.run((ctx) => ctx.db.query('byokKeys').collect())).toHaveLength(0);
});
