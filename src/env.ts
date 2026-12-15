import { defineEnvVars } from '@sveltejs/kit/env';
// Missing values are allowed: each feature validates its own settings when enabled.
const schema = (value: string | undefined) => value;
export const variables = defineEnvVars({
	PUBLIC_CONVEX_URL: { public: true, schema },
	PUBLIC_SITE_URL: { public: true, schema },
	RUST_API_URL: { schema },
	AUTH_ENABLED: { schema },
	AUTH_PROVIDER: { schema },
	AUTH_PROFILE: { schema },
	AUTH_CLIENT_ID: { schema },
	AUTH_CLIENT_SECRET: { schema },
	AUTH_SESSION_SECRET: { schema },
	CAPABILITY_ACCESS_TOKEN: { schema }
});
