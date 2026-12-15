import { LANDING } from '#lib/seo/copy.ts';
import { origin } from '#lib/seo/site.ts';

export function GET() {
	const base = origin();
	const block = (l: 'id' | 'en') => {
		const c = LANDING[l];
		return [
			`# ${c.title}`,
			'',
			c.lead,
			'',
			`## ${c.howTitle}`,
			...c.steps.map((s, i) => `${i + 1}. ${s.name}: ${s.text}`),
			'',
			`## ${c.featuresTitle}`,
			...c.features.map((f) => `- ${f.title}: ${f.text}`),
			'',
			`## ${c.faqTitle}`,
			...c.faq.flatMap((f) => [`### ${f.q}`, f.a, ''])
		].join('\n');
	};
	const body = `${block('en')}\n\n---\n\n${block('id')}\n\nApp: ${base}/app\n`;
	return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
