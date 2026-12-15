// Server-side model calls. Endpoints are fixed per provider; clients cannot choose a URL.

export const BYOK_PROVIDERS = ['openai', 'anthropic', 'google', 'openrouter', 'ollama'] as const;
export type ByokProvider = (typeof BYOK_PROVIDERS)[number];

export interface Call {
	provider: ByokProvider;
	model: string;
	key: string;
	system: string;
	user: string;
	maxTokens: number;
	/** Only for provider "ollama": an OpenAI-compatible base URL from the server env. */
	baseUrl?: string;
}

const TIMEOUT_MS = 30_000;

async function json(res: Response) {
	const text = await res.text();
	try {
		return JSON.parse(text);
	} catch {
		return { error: { message: `HTTP ${res.status}` } };
	}
}

export async function complete(c: Call): Promise<string> {
	const signal = AbortSignal.timeout(TIMEOUT_MS);
	if (c.provider === 'anthropic') {
		const res = await fetch('https://api.anthropic.com/v1/messages', {
			method: 'POST',
			signal,
			redirect: 'error',
			headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01' },
			body: JSON.stringify({ model: c.model, max_tokens: c.maxTokens, system: c.system, messages: [{ role: 'user', content: c.user }] })
		});
		const j = await json(res);
		if (!res.ok) throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
		return (j.content ?? []).map((p: { text?: string }) => p.text ?? '').join('');
	}
	if (c.provider === 'google') {
		const res = await fetch(
			`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.model)}:generateContent`,
			{
				method: 'POST',
				signal,
				redirect: 'error',
				headers: { 'content-type': 'application/json', 'x-goog-api-key': c.key },
				body: JSON.stringify({
					systemInstruction: { parts: [{ text: c.system }] },
					contents: [{ role: 'user', parts: [{ text: c.user }] }],
					generationConfig: { maxOutputTokens: c.maxTokens, responseMimeType: 'application/json' }
				})
			}
		);
		const j = await json(res);
		if (!res.ok) throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
		return (j.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('');
	}
	const url =
		c.provider === 'openrouter'
			? 'https://openrouter.ai/api/v1/chat/completions'
			: c.provider === 'ollama'
				? `${c.baseUrl ?? 'https://ollama.com/v1'}/chat/completions`
				: 'https://api.openai.com/v1/chat/completions';
	const res = await fetch(url, {
		method: 'POST',
		signal,
		redirect: 'error',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${c.key}` },
		body: JSON.stringify({
			model: c.model,
			max_tokens: c.maxTokens,
			messages: [
				{ role: 'system', content: c.system },
				{ role: 'user', content: c.user }
			],
			...(c.provider === 'openai' ? { store: false } : {})
		})
	});
	const j = await json(res);
	if (!res.ok) throw new Error(j?.error?.message ?? `HTTP ${res.status}`);
	return j.choices?.[0]?.message?.content ?? '';
}

/** Only fixed https://… origins without credentials/query are accepted for the default endpoint. */
export function safeBaseUrl(raw: string | undefined): string {
	const url = new URL(raw || 'https://ollama.com/v1');
	if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
		throw new Error('OLLAMA_BASE_URL must be a plain https URL');
	return url.toString().replace(/\/$/, '');
}
