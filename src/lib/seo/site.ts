import * as env from '$app/env/public';
import { siteOrigin } from '#lib/config/metadata.ts';

/** Canonical origin for absolute URLs (never taken from the request Host header). */
export function origin(): string {
	return siteOrigin(env.PUBLIC_SITE_URL) ?? 'https://tot.manef.dev';
}

export { BRAND, PUBLISHER } from './brand.ts';
