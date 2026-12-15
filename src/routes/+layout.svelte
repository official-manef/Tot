<script lang="ts">
	import '#lib/styles/app.css';
	import { onMount } from 'svelte';
	import * as env from '$app/env/public';
	import { setupAuth, setupConvex, useConvexClient } from 'convex-svelte';
	import { cloud, pullOrPush, refreshStatus, schedulePush } from '#lib/state/cloud.svelte.ts';
	import { onSaved } from '#lib/state/app.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Session changes trigger a full reload (/auth/login, /auth/logout), so the initial value is enough.
	// svelte-ignore state_referenced_locally
	const auth = data.auth;
	const session = auth.session;
	const convexUrl = env.PUBLIC_CONVEX_URL;
	cloud.enabled = Boolean(convexUrl && auth.enabled);
	cloud.signedIn = Boolean(session);
	cloud.email = session?.email ?? null;

	if (convexUrl) {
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
						body: JSON.stringify({ forceRefreshToken }),
						signal: AbortSignal.timeout(15_000)
					});
					if (!response.ok) return null;
					const result: unknown = await response.json();
					return result && typeof result === 'object' && 'idToken' in result && typeof result.idToken === 'string'
						? result.idToken
						: null;
				} catch {
					return null;
				}
			}
		}));
		cloud.client = useConvexClient();
	}

	onMount(() => {
		if (!cloud.client || !cloud.signedIn) return;
		onSaved(schedulePush);
		void pullOrPush();
		void refreshStatus();
	});
</script>

{@render children()}
