import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { isRedirect, type RequestEvent } from '@sveltejs/kit';
import { authConfiguration, establishSession, readSession, storageScope } from '#lib/server/auth/session.ts';
import { POST } from './+server.ts';

const { privateEnv, publicEnv } = vi.hoisted(() => ({
	privateEnv: {} as Record<string, string>,
	publicEnv: { PUBLIC_SITE_URL: 'https://app.example.com' }
}));
vi.mock('$app/env/private', () => privateEnv);
vi.mock('$app/env/public', () => publicEnv);

function cookies() {
	const values = new Map<string, string>();
	return {
		values,
		api: {
			get: (name: string) => values.get(name),
			set: (name: string, value: string) => {
				values.set(name, value);
			},
			delete: (name: string) => {
				values.delete(name);
			}
		} as unknown as RequestEvent['cookies']
	};
}

function event(request: Request, jar = cookies()) {
	return {
		cookies: jar.api,
		request,
		url: new URL(request.url),
		setHeaders: vi.fn(),
		values: jar.values
	};
}

function config() {
	const value = authConfiguration();
	if (!value.enabled) throw new Error('Test auth is disabled.');
	return value;
}

const tokens = (subject = 'member-1') => ({
	subject,
	email: `${subject}@example.com`,
	idToken: `${subject}-token`,
	idTokenExpiresAt: Math.floor(Date.now() / 1000) + 3600,
	refreshToken: `${subject}-refresh`
});

async function signedIn(subject = 'member-1') {
	const jar = cookies();
	const current = event(new Request(`${publicEnv.PUBLIC_SITE_URL}/auth/logout`), jar);
	await establishSession(current, config(), tokens(subject));
	const session = await readSession(current);
	if (!session) throw new Error('Expected a session.');
	return { jar, scope: await storageScope(session.tokenIdentifier), cookie: [...jar.values.entries()] };
}

function logoutRequest(init: { accept?: string; contentType?: string; body?: string | null }) {
	const headers = new Headers({ origin: publicEnv.PUBLIC_SITE_URL });
	if (init.accept) headers.set('accept', init.accept);
	if (init.contentType) headers.set('content-type', init.contentType);
	return new Request(`${publicEnv.PUBLIC_SITE_URL}/auth/logout`, {
		method: 'POST',
		headers,
		body: init.body ?? undefined
	});
}

beforeEach(() => {
	Object.assign(privateEnv, {
		AUTH_ENABLED: 'true',
		AUTH_CLIENT_ID: 'test-client',
		AUTH_CLIENT_SECRET: 'test-secret',
		AUTH_SESSION_SECRET: Buffer.alloc(32, 7).toString('base64url')
	});
});
afterEach(() => vi.useRealTimers());

test('matching scope returns 204 and clears the session', async () => {
	const { jar, scope } = await signedIn();
	const current = event(
		logoutRequest({
			accept: 'application/json',
			contentType: 'application/json',
			body: JSON.stringify({ scope })
		}),
		jar
	);
	const response = await POST(current as unknown as Parameters<typeof POST>[0]);
	expect(response.status).toBe(204);
	expect(await readSession(current)).toBeNull();
	expect(jar.values.size).toBe(0);
});

test('mismatched scope returns 409 and keeps account B signed in', async () => {
	const accountA = await signedIn('member-1');
	const accountB = await signedIn('member-2');
	const current = event(
		logoutRequest({
			accept: 'application/json',
			contentType: 'application/json',
			body: JSON.stringify({ scope: accountA.scope })
		}),
		accountB.jar
	);
	const response = await POST(current as unknown as Parameters<typeof POST>[0]);
	expect(response.status).toBe(409);
	expect(await response.json()).toEqual({ error: 'stale_session' });
	expect(response.headers.get('cache-control')).toBe('no-store');
	const session = await readSession(current);
	expect(session?.subject).toBe('member-2');
	expect(accountB.jar.values.size).toBeGreaterThan(0);
});

test('invalid scope returns 400 and does not clear the session', async () => {
	const { jar } = await signedIn();
	const current = event(
		logoutRequest({
			accept: 'application/json',
			contentType: 'application/json',
			body: JSON.stringify({ scope: 'not-a-valid-scope' })
		}),
		jar
	);
	const response = await POST(current as unknown as Parameters<typeof POST>[0]);
	expect(response.status).toBe(400);
	expect((await readSession(current))?.subject).toBe('member-1');
});

test('JSON logout rejects missing scope, missing content-type, empty body, or non-object payloads without clearing session', async () => {
	const cases = [
		{ accept: 'application/json', contentType: 'application/json', body: '' },
		{ accept: 'application/json', body: '' },
		{ accept: 'application/json', contentType: 'application/json', body: '{}' },
		{ accept: 'application/json', contentType: 'application/json', body: '[]' },
		{ accept: 'application/json', contentType: 'application/json', body: 'null' },
		{ accept: 'application/json; charset=utf-8', contentType: 'application/json', body: '{}' }
	];
	for (const init of cases) {
		const { jar } = await signedIn();
		const current = event(logoutRequest(init), jar);
		const response = await POST(current as unknown as Parameters<typeof POST>[0]);
		expect(response.status).toBe(400);
		expect((await readSession(current))?.subject).toBe('member-1');
	}
});

test('mismatched scope with parameterized Accept header still returns 409 and keeps account B signed in', async () => {
	const accountA = await signedIn('member-1');
	const accountB = await signedIn('member-2');
	const current = event(
		logoutRequest({
			accept: 'application/json; charset=utf-8',
			contentType: 'application/json; charset=utf-8',
			body: JSON.stringify({ scope: accountA.scope })
		}),
		accountB.jar
	);
	const response = await POST(current as unknown as Parameters<typeof POST>[0]);
	expect(response.status).toBe(409);
	expect((await readSession(current))?.subject).toBe('member-2');
});

test('non-JSON form POST redirects 303 and clears the session', async () => {
	const { jar } = await signedIn();
	const current = event(
		logoutRequest({
			accept: 'text/html',
			contentType: 'application/x-www-form-urlencoded',
			body: ''
		}),
		jar
	);
	try {
		await POST(current as unknown as Parameters<typeof POST>[0]);
		throw new Error('Expected a redirect.');
	} catch (error) {
		expect(isRedirect(error)).toBe(true);
		if (isRedirect(error)) {
			expect(error.status).toBe(303);
			expect(error.location).toBe('/');
		}
	}
	expect(await readSession(current)).toBeNull();
});
