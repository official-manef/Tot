import { error } from '@sveltejs/kit';
import { readJsonBody, requireAppOrigin } from '#lib/server/access.ts';
import { configuredAuth, getConvexToken } from '#lib/server/auth/session.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const config = configuredAuth();
	requireAppOrigin(event.request, config.origin);
	const body = await readJsonBody(event.request, 256);
	if (
		!body ||
		typeof body !== 'object' ||
		Array.isArray(body) ||
		Object.keys(body).some((key) => key !== 'forceRefreshToken' && key !== 'scope') ||
		!('scope' in body) || typeof body.scope !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.scope) ||
		('forceRefreshToken' in body && typeof body.forceRefreshToken !== 'boolean')
	)
		error(400, 'Send the current account scope and an optional boolean forceRefreshToken.');
	const idToken = await getConvexToken(event, { scope: body.scope, forceRefreshToken: 'forceRefreshToken' in body && body.forceRefreshToken === true });
	return Response.json(
		{ idToken },
		{ headers: { 'cache-control': 'no-store', pragma: 'no-cache' } }
	);
};
