import { HOME_PATH, HOW_PATH } from '#lib/seo/copy.ts';
import { origin } from '#lib/seo/site.ts';

const PAIRS = [HOME_PATH, HOW_PATH];

export function GET() {
	const base = origin();
	const urls = PAIRS.flatMap((pair) =>
		(['id', 'en'] as const).map(
			(l) => `  <url>
    <loc>${base}${pair[l]}</loc>
    <xhtml:link rel="alternate" hreflang="id" href="${base}${pair.id}"/>
    <xhtml:link rel="alternate" hreflang="en" href="${base}${pair.en}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${base}${pair.id}"/>
    <changefreq>weekly</changefreq>
    <priority>${pair === HOME_PATH ? '1.0' : '0.7'}</priority>
  </url>`
		)
	);
	const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
	return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
