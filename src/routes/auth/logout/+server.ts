import { redirect } from '@sveltejs/kit';
import { requireAppOrigin } from '#lib/server/access.ts';
import { clearSession, configuredAuth } from '#lib/server/auth/session.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = (event) => {
	const config = configuredAuth();
	requireAppOrigin(event.request, config.origin);
	clearSession(event, config);
	event.setHeaders({ 'cache-control': 'no-store' });
	if (event.request.headers.get('accept') === 'application/json') return new Response(null, { status: 204 });
	redirect(303, '/');
};
