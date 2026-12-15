import * as env from '$app/env/public';
import { siteOrigin } from '#lib/config/metadata.ts';

/** Canonical origin for absolute URLs (never taken from the request Host header). */
export function origin(): string {
	return siteOrigin(env.PUBLIC_SITE_URL) ?? 'https://tot.manef.dev';
}

export const BRAND = { id: 'Pilih Prioritas', en: 'Pick Priorities' } as const;
export const PUBLISHER = { name: 'MANEF', url: 'https://manef.dev' } as const;
