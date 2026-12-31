import { redirect } from '@sveltejs/kit';
import { requireAppOrigin } from '#lib/server/access.ts';
import { clearSession, configuredAuth, readSession, storageScope } from '#lib/server/auth/session.ts';
import type { RequestHandler } from './$types';

const MAX_LOGOUT_BODY = 256;
const SCOPE = /^[A-Za-z0-9_-]{43}$/;

async function readOptionalJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
	const declared = request.headers.get('content-length');
	if (declared && (!/^\d+$/.test(declared) || Number(declared) > MAX_LOGOUT_BODY)) return { ok: false };
	let buffer: ArrayBuffer;
	try {
		buffer = await request.arrayBuffer();
	} catch {
		return { ok: false };
	}
	if (buffer.byteLength > MAX_LOGOUT_BODY) return { ok: false };
	if (buffer.byteLength === 0) return { ok: true, body: undefined };
	try {
		const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
		if (!text.trim()) return { ok: true, body: undefined };
		return { ok: true, body: JSON.parse(text) as unknown };
	} catch {
		return { ok: false };
	}
}

export const POST: RequestHandler = async (event) => {
	const config = configuredAuth();
	requireAppOrigin(event.request, config.origin);
	event.setHeaders({ 'cache-control': 'no-store' });
	const accept = (event.request.headers.get('accept') ?? '').toLowerCase();
	const contentType = (event.request.headers.get('content-type') ?? '').toLowerCase();
	const wantsJson = accept.includes('application/json') || contentType.includes('application/json');
	if (wantsJson) {
		if (!contentType.includes('application/json')) {
			return new Response(null, { status: 400, headers: { 'cache-control': 'no-store' } });
		}
		const parsed = await readOptionalJson(event.request);
		const body = parsed.ok ? parsed.body : undefined;
		if (
			!parsed.ok ||
			!body ||
			typeof body !== 'object' ||
			Array.isArray(body) ||
			Object.keys(body).some((key) => key !== 'scope') ||
			!('scope' in body)
		) {
			return new Response(null, { status: 400, headers: { 'cache-control': 'no-store' } });
		}
		const scope = (body as { scope: unknown }).scope;
		if (typeof scope !== 'string' || !SCOPE.test(scope)) {
			return new Response(null, { status: 400, headers: { 'cache-control': 'no-store' } });
		}
		const session = await readSession(event);
		if (session && (await storageScope(session.tokenIdentifier)) !== scope) {
			return Response.json(
				{ error: 'stale_session' },
				{ status: 409, headers: { 'cache-control': 'no-store' } }
			);
		}
		clearSession(event, config);
		return new Response(null, { status: 204 });
	}
	clearSession(event, config);
	redirect(303, '/');
};
