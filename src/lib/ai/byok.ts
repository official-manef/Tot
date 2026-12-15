// Optional BYOK AI. The browser calls the provider directly with the user's own key, so
// the key never passes through this app's server. The key is held in memory only.
// Model output is untrusted text: it is length-capped, validated against the tag
// vocabulary, rendered as plain text, and every suggestion needs the user's tap to apply.

import { TAG_BY_KEY } from '#lib/content/tags.ts';

export type Provider = 'openai' | 'anthropic' | 'google' | 'openrouter';

export interface AiConfig {
	provider: string;
	model: string;
	key: string;
}

export const PROVIDERS: { key: Provider; label: string; modelHint: string; keyHint: string }[] = [
	{ key: 'openai', label: 'OpenAI', modelHint: 'ID model dari akun OpenAI-mu', keyHint: 'sk-…' },
	{ key: 'anthropic', label: 'Anthropic (Claude)', modelHint: 'mis. claude-haiku-5-5', keyHint: 'sk-ant-…' },
	{ key: 'google', label: 'Google Gemini', modelHint: 'ID model Gemini dari AI Studio', keyHint: 'AIza…' },
	{ key: 'openrouter', label: 'OpenRouter', modelHint: 'mis. vendor/nama-model', keyHint: 'sk-or-…' }
];

export function aiReady(c: AiConfig): boolean {
	return c.key.trim().length >= 8 && c.model.trim().length > 0;
}

const MAX_OUT = 900;

async function complete(c: AiConfig, system: string, user: string, signal: AbortSignal): Promise<string> {
	const key = c.key.trim();
	const model = c.model.trim();
	let res: Response;
	if (c.provider === 'anthropic') {
		res = await fetch('https://api.anthropic.com/v1/messages', {
			method: 'POST',
			signal,
			headers: {
				'content-type': 'application/json',
				'x-api-key': key,
				'anthropic-version': '2023-06-01',
				'anthropic-dangerous-direct-browser-access': 'true'
			},
			body: JSON.stringify({ model, max_tokens: MAX_OUT, system, messages: [{ role: 'user', content: user }] })
		});
		const j = await res.json();
		if (!res.ok) throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
		return (j.content ?? []).map((p: { text?: string }) => p.text ?? '').join('');
	}
	if (c.provider === 'google') {
		res = await fetch(
			`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
			{
				method: 'POST',
				signal,
				headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
				body: JSON.stringify({
					systemInstruction: { parts: [{ text: system }] },
					contents: [{ role: 'user', parts: [{ text: user }] }],
					generationConfig: { maxOutputTokens: MAX_OUT, responseMimeType: 'application/json' }
				})
			}
		);
		const j = await res.json();
		if (!res.ok) throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
		return (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
	}
	const url =
		c.provider === 'openrouter'
			? 'https://openrouter.ai/api/v1/chat/completions'
			: 'https://api.openai.com/v1/chat/completions';
	res = await fetch(url, {
		method: 'POST',
		signal,
		headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
		body: JSON.stringify({
			model,
			max_completion_tokens: MAX_OUT,
			messages: [
				{ role: 'system', content: system },
				{ role: 'user', content: user }
			],
			...(c.provider === 'openai' ? { store: false } : {})
		})
	});
	const j = await res.json();
	if (!res.ok) throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
	return j.choices?.[0]?.message?.content ?? '';
}

export function extractJson(text: string): unknown {
	const start = text.indexOf('{');
	const end = text.lastIndexOf('}');
	if (start < 0 || end <= start) throw new Error('AI tidak mengembalikan JSON');
	return JSON.parse(text.slice(start, end + 1));
}

function clean(s: unknown, max: number): string {
	return typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function validTag(t: unknown): string | undefined {
	return typeof t === 'string' && TAG_BY_KEY.has(t) ? t : undefined;
}

async function ask(c: AiConfig, system: string, user: string): Promise<unknown> {
	const ctrl = new AbortController();
	const timer = setTimeout(() => ctrl.abort(), 30_000);
	try {
		const raw = await complete(c, system, user, ctrl.signal);
		return extractJson(raw.replaceAll(c.key, '[key]'));
	} catch (e) {
		const msg = e instanceof Error ? e.message : String(e);
		throw new Error(msg.replaceAll(c.key, '[key]').slice(0, 200));
	} finally {
		clearTimeout(timer);
	}
}

const BASE =
	'Kamu asisten prioritas berbahasa Indonesia. Jawab HANYA JSON valid tanpa teks lain. ' +
	'Kalimat pendek, konkret, tanpa janji berlebihan, tanpa saran medis.';
const TAG_LIST = [...TAG_BY_KEY.keys()].join(', ');

/** Split a vague item into 2–3 concrete next actions. */
export async function splitItem(c: AiConfig, title: string): Promise<string[]> {
	const j = (await ask(
		c,
		BASE,
		`Pecah item ini jadi 2 atau 3 langkah konkret yang bisa dikerjakan terpisah (maks 60 karakter tiap langkah, diawali kata kerja).\nItem: "${clean(title, 200)}"\nFormat: {"parts":["...","..."]}`
	)) as { parts?: unknown[] };
	const parts = (j.parts ?? []).map((p) => clean(p, 60)).filter(Boolean);
	if (parts.length < 2) throw new Error('Saran AI kurang dari dua langkah');
	return parts.slice(0, 3);
}

export interface GrillQuestion {
	q: string;
	a: { label: string; tag?: string };
	b: { label: string; tag?: string };
}

/** Grill-me, the easy way: up to 3 this-or-that questions that clarify one item. */
export async function grill(c: AiConfig, title: string, tags: string[]): Promise<GrillQuestion[]> {
	const j = (await ask(
		c,
		BASE,
		`Buat maksimal 3 pertanyaan "ini atau itu" untuk memperjelas kenapa item ini penting dan seberapa berat. ` +
			`Setiap opsi maksimal 30 karakter. Jika opsi menunjukkan sifat, isi "tag" dengan salah satu dari: ${TAG_LIST}; jika tidak, kosongkan.\n` +
			`Item: "${clean(title, 200)}" (tag sekarang: ${tags.join(', ') || 'belum ada'})\n` +
			`Format: {"questions":[{"q":"...","a":{"label":"...","tag":"..."},"b":{"label":"...","tag":"..."}}]}`
	)) as { questions?: { q?: unknown; a?: { label?: unknown; tag?: unknown }; b?: { label?: unknown; tag?: unknown } }[] };
	return (j.questions ?? [])
		.map((x) => ({
			q: clean(x.q, 120),
			a: { label: clean(x.a?.label, 30), tag: validTag(x.a?.tag) },
			b: { label: clean(x.b?.label, 30), tag: validTag(x.b?.tag) }
		}))
		.filter((x) => x.q && x.a.label && x.b.label)
		.slice(0, 3);
}

/** A short personal push in the tone the engine chose. */
export async function coach(c: AiConfig, tone: string, focus: string[], context: string): Promise<string> {
	const j = (await ask(
		c,
		BASE,
		`Tulis satu dorongan (maks 280 karakter) bernada ${tone} untuk orang yang akan ${context}. ` +
			`Fokusnya: ${focus.map((f) => `"${clean(f, 80)}"`).join(', ')}. ` +
			`Nada lembut = hangat dan memaafkan; tegas = langsung tanpa merendahkan. Format: {"text":"..."}`
	)) as { text?: unknown };
	const text = clean(j.text, 280);
	if (!text) throw new Error('AI tidak mengembalikan teks');
	return text;
}
