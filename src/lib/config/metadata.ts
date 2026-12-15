/** The configured public origin. Never derived from an incoming Host header. */
export function siteOrigin(value = '') {
	if (!value) return undefined;
	const url = new URL(value);
	if (
		!['https:', 'http:'].includes(url.protocol) ||
		url.username ||
		url.password ||
		url.pathname !== '/' ||
		url.search ||
		url.hash
	) {
		throw new Error('PUBLIC_SITE_URL must be an HTTP(S) origin without credentials, path, query or fragment.');
	}
	if (url.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
		throw new Error('PUBLIC_SITE_URL must use HTTPS outside local development.');
	}
	return url.origin;
}
