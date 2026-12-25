import { expect, test, vi } from 'vitest';
import { GET } from './+server.ts';

vi.mock('#lib/seo/site.ts', () => ({ origin: () => 'https://tot.manef.dev' }));

test('every robots group keeps private routes excluded and public pages allowed', async () => {
	const response = GET();
	expect(response.status).toBe(200);
	expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
	expect(response.headers.get('cache-control')).toBe('public, max-age=3600');
	const lines = (await response.text()).split('\n');
	const rules = new Map<string, string[]>();
	let agent: string | undefined;
	for (const line of lines) {
		if (line.startsWith('User-agent: ')) {
			agent = line.slice('User-agent: '.length);
			expect(rules.has(agent)).toBe(false);
			rules.set(agent, []);
		} else if (agent && /^(Allow|Disallow): /.test(line)) {
			rules.get(agent)!.push(line);
		}
	}
	expect([...rules.keys()]).toEqual([
		'*', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot',
		'Claude-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended'
	]);
	for (const group of rules.values()) {
		expect(group).toEqual(['Allow: /', 'Disallow: /auth/', 'Disallow: /api/', 'Disallow: /app']);
	}
	expect(lines.filter((line) => line.startsWith('Sitemap: '))).toEqual([
		'Sitemap: https://tot.manef.dev/sitemap.xml'
	]);
});
