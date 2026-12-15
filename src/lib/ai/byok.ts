// AI features run on the server (Convex): the shared default model (Ollama) with quotas,
// or the user's own key, stored encrypted server-side. No API key lives in the browser.
// Output is already validated server-side; the UI still renders it as plain text and
// requires a tap to apply anything.

import { aiRun, cloud } from '#lib/state/cloud.svelte.ts';

export type Provider = 'openai' | 'anthropic' | 'google' | 'openrouter' | 'ollama';

export interface AiConfig {
	mode: 'default' | 'byok';
}

export const PROVIDERS: { key: Provider; label: string; modelHint: string; keyHint: string }[] = [
	{ key: 'openai', label: 'OpenAI', modelHint: 'ID model dari akun OpenAI-mu', keyHint: 'sk-…' },
	{ key: 'anthropic', label: 'Anthropic (Claude)', modelHint: 'mis. claude-haiku-5-5', keyHint: 'sk-ant-…' },
	{ key: 'google', label: 'Google Gemini', modelHint: 'ID model Gemini dari AI Studio', keyHint: 'AIza…' },
	{ key: 'openrouter', label: 'OpenRouter', modelHint: 'mis. vendor/nama-model', keyHint: 'sk-or-…' },
	{ key: 'ollama', label: 'Ollama Cloud', modelHint: 'ID model di ollama.com', keyHint: 'kunci ollama.com' }
];

export function aiReady(c: AiConfig): boolean {
	const s = cloud.status;
	if (!cloud.signedIn || !s) return false;
	return c.mode === 'byok' ? Boolean(s.byok) : s.defaultReady && s.defaultUsed < s.defaultLimit;
}

export function extractJson(text: string): unknown {
	const start = text.indexOf('{');
	const end = text.lastIndexOf('}');
	if (start < 0 || end <= start) throw new Error('AI tidak mengembalikan JSON');
	return JSON.parse(text.slice(start, end + 1));
}

export async function splitItem(c: AiConfig, title: string): Promise<string[]> {
	return (await aiRun<{ parts: string[] }>('split', c.mode, { title })).parts;
}

export interface GrillQuestion {
	q: string;
	a: { label: string; tag?: string };
	b: { label: string; tag?: string };
}

export async function grill(c: AiConfig, title: string, tags: string[]): Promise<GrillQuestion[]> {
	return (await aiRun<{ questions: GrillQuestion[] }>('grill', c.mode, { title, tags })).questions;
}

export async function coach(c: AiConfig, tone: string, focus: string[], context: string): Promise<string> {
	return (await aiRun<{ text: string }>('coach', c.mode, { tone, focus, context })).text;
}
