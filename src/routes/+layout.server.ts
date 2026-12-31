import { authConfiguration, readSession, storageScope } from '#lib/server/auth/session.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	event.depends('app:session');
	event.setHeaders({ 'cache-control': 'private, no-store' });
	const session = await readSession(event);
	return {
		locale: event.locals.locale,
		auth: {
			enabled: authConfiguration().enabled,
			// Public display fields and a local storage namespace. Tokens stay server-side.
			session: session ? { scope: await storageScope(session.tokenIdentifier), email: session.email ?? null, expiresAt: session.expiresAt } : null
		}
	};
};
