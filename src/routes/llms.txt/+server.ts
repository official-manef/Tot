import { HOME_PATH, HOW_PATH, LANDING } from '#lib/seo/copy.ts';
import { origin } from '#lib/seo/site.ts';

// llms.txt: a short, plain-text map for AI answer engines (https://llmstxt.org).
export function GET() {
	const base = origin();
	const en = LANDING.en;
	const body = `# Pick Priorities (Pilih Prioritas)

> ${en.description}

Free web app (PWA) by MANEF. Languages: Indonesian (default) and English. Works offline; optional Google sign-in for sync and AI.

## Pages
- [Home (Indonesian)](${base}${HOME_PATH.id}): what it is, 3 steps, FAQ
- [Home (English)](${base}${HOME_PATH.en}): same in English
- [How it works (English)](${base}${HOW_PATH.en}): the maths — Bayesian Bradley–Terry–Davidson, information-based questions, checkpoints, focus rules
- [Cara kerja (Indonesian)](${base}${HOW_PATH.id})
- [Full text for LLMs](${base}/llms-full.txt)

## Key facts
- Method: pairwise comparison (“this or that”), Bayesian Bradley–Terry–Davidson model with ties, Laplace posterior, 400 Monte Carlo samples for certainty.
- Question choice: expected information ½·ln(1 + s²·h(m)), weighted towards the top-k boundary.
- Consistency checkpoint every 5 answers: stated-vs-revealed values, preference cycles, most surprising answer.
- Focus rhythms: Pomodoro 25/5, Warm-up 15/5, Deep 50/10, 52/17, 90/20, Flowtime; breaks suggest water, 20-20-20 eye rule, stretching, box breathing.
- Privacy: local-first browser data is stored as plaintext (not encrypted) in the browser profile; anyone using the same profile can read it. The session cookie is encrypted. Built-in AI has per-user daily limits; users’ own API keys are encrypted with AES-256-GCM server-side.
- App: ${base}/app
`;
	return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
