<script lang="ts">
	import '@fontsource/outfit/latin-400.css';
	import '@fontsource/outfit/latin-600.css';
	import '@fontsource/outfit/latin-800.css';
	import '@fontsource/pixelify-sans/latin-500.css';
	import '@fontsource/pixelify-sans/latin-700.css';
	import '#lib/styles/app.css';
	import { onMount } from 'svelte';
	import * as env from '$app/env/public';
	import { setupAuth, setupConvex, useConvexClient } from 'convex-svelte';
	import { cloud, exitStaleSession, pullOrPush, refreshStatus, schedulePush, setAccountScope, watchAccount } from '#lib/state/cloud.svelte.ts';
	import { onSaved, selectStorage, watchGuestReset } from '#lib/state/app.svelte.ts';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';
	import { browser } from '$app/env';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Session changes trigger a full reload (/auth/login, /auth/logout), so the initial value is enough.
	// svelte-ignore state_referenced_locally
	const auth = data?.auth ?? { enabled: false, session: null };
	const session = auth.session;
	// Module state is shared on the server, so only the browser copy is set.
	// svelte-ignore state_referenced_locally
	if (browser && data?.locale) i18n.locale = data.locale;
	const convexUrl = env.PUBLIC_CONVEX_URL;
	if (browser) {
		selectStorage(session?.scope ?? null);
		setAccountScope(session?.scope ?? null, session?.expiresAt ?? null);
		cloud.enabled = Boolean(convexUrl && auth.enabled);
		cloud.signedIn = Boolean(session?.scope);
		cloud.email = session?.email ?? null;
	}

	if (browser && convexUrl && session?.scope) {
		setupConvex(convexUrl);
		setupAuth(() => ({
			isLoading: false,
			isAuthenticated: Boolean(session),
			fetchAccessToken: async ({ forceRefreshToken }) => {
				if (!session) return null;
				try {
					const response = await fetch('/auth/token', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ forceRefreshToken, scope: session.scope }),
						signal: AbortSignal.timeout(15_000)
					});
					if (!response.ok) return null;
					const result: unknown = await response.json();
					if (result && typeof result === 'object' && 'idToken' in result && typeof result.idToken === 'string')
						return result.idToken;
					if (
						result &&
						typeof result === 'object' &&
						'idToken' in result &&
						result.idToken === null &&
						(typeof navigator === 'undefined' || navigator.onLine)
					) {
						exitStaleSession();
					}
					return null;
				} catch {
					return null;
				}
			}
		}));
		cloud.client = useConvexClient();
	}

	onMount(() => {
		if (!session?.scope) return watchGuestReset();
		if (cloud.client) {
			onSaved(schedulePush);
			void pullOrPush();
			void refreshStatus();
		}
		return watchAccount(session.scope, session.expiresAt);
	});
</script>

{@render children()}
