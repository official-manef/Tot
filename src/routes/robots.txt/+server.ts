import { origin } from '#lib/seo/site.ts';

export const prerender = false;

// Search and AI answer engines may read the public pages; private and auth routes are excluded.
export function GET() {
	const base = origin();
	const body = [
		'User-agent: *',
		'Allow: /',
		'Disallow: /auth/',
		'Disallow: /api/',
		'Disallow: /app',
		'',
		'# AI answer engines: public pages and llms.txt are welcome.',
		...['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended'].flatMap(
			(bot) => [`User-agent: ${bot}`, 'Allow: /', 'Disallow: /auth/', 'Disallow: /api/', 'Disallow: /app', '']
		),
		`Sitemap: ${base}/sitemap.xml`,
		''
	].join('\n');
	return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
