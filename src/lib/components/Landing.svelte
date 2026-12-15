<script lang="ts">
	import type { Locale } from '#lib/i18n/locale.ts';
	import { HOME_PATH, HOW_PATH, LANDING } from '#lib/seo/copy.ts';
	import { BRAND, origin, PUBLISHER } from '#lib/seo/site.ts';
	import Seo from './Seo.svelte';

	let { locale }: { locale: Locale } = $props();
	const c = $derived(LANDING[locale]);
	const other: Locale = $derived(locale === 'id' ? 'en' : 'id');
	const base = origin();

	const jsonld = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: BRAND[locale],
			alternateName: BRAND[other],
			url: base + HOME_PATH[locale],
			description: c.description,
			applicationCategory: 'ProductivityApplication',
			operatingSystem: 'Web, Android, iOS, Windows, macOS, Linux',
			browserRequirements: 'Requires JavaScript and WebAssembly',
			inLanguage: ['id', 'en'],
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
			featureList: c.features.map((f) => f.title),
			publisher: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url }
		},
		{
			'@context': 'https://schema.org',
			'@type': 'HowTo',
			name: c.howTitle,
			totalTime: 'PT5M',
			step: c.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, text: s.text }))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: c.faq.map((f) => ({
				'@type': 'Question',
				name: f.q,
				acceptedAnswer: { '@type': 'Answer', text: f.a }
			}))
		},
		{
			'@context': 'https://schema.org',
			'@type': 'Organization',
			name: PUBLISHER.name,
			url: PUBLISHER.url,
			logo: `${base}/icons/icon-512.png`
		}
	]);

	function remember(l: Locale) {
		document.cookie = `pp_lang=${l}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
	}
</script>

<Seo
	{locale}
	title={c.title}
	description={c.description}
	path={HOME_PATH[locale]}
	alternates={HOME_PATH}
	{jsonld}
/>

<header class="bar">
	<a class="brand" href={HOME_PATH[locale]}><img class="gem" src="/favicon.svg" alt="" width="22" height="22" /> {BRAND[locale]}</a>
	<nav>
		<a href={HOW_PATH[locale]}>{c.learnMore}</a>
		<a href={HOME_PATH[other]} hreflang={other} lang={other} onclick={() => remember(other)}>{c.switchLang}</a>
	</nav>
</header>

<main class="landing">
	<section class="hero">
		<div class="gems" aria-hidden="true"><img src="/favicon.svg" alt="" width="64" height="64" /></div>
		<h1>{c.h1}</h1>
		<p class="lead">{c.lead}</p>
		<p><a class="btn primary big" href="/app" onclick={() => remember(locale)}>{c.cta}</a></p>
		<p class="muted small">{c.ctaNote}</p>
	</section>

	<section aria-labelledby="how">
		<h2 id="how">{c.howTitle}</h2>
		<ol class="steps">
			{#each c.steps as s, i (s.name)}
				<li><span class="n" aria-hidden="true">{i + 1}</span><b>{s.name}</b><span class="txt">{s.text}</span></li>
			{/each}
		</ol>
	</section>

	<section aria-labelledby="features">
		<h2 id="features">{c.featuresTitle}</h2>
		<ul class="features">
			{#each c.features as f (f.title)}
				<li><span class="ic" aria-hidden="true">{f.icon}</span><h3>{f.title}</h3><p>{f.text}</p></li>
			{/each}
		</ul>
	</section>

	<section aria-labelledby="faq">
		<h2 id="faq">{c.faqTitle}</h2>
		{#each c.faq as f (f.q)}
			<details>
				<summary><h3>{f.q}</h3></summary>
				<p>{f.a}</p>
			</details>
		{/each}
	</section>

	<section class="end">
		<a class="btn primary big" href="/app" onclick={() => remember(locale)}>{c.cta}</a>
		<p class="muted small"><a href={HOW_PATH[locale]}>{c.learnMore}</a> · <a href="/llms.txt">llms.txt</a></p>
	</section>
</main>

<footer class="foot muted small">© {new Date().getFullYear()} {PUBLISHER.name} · <a href={PUBLISHER.url}>manef.dev</a></footer>

<style>
	.bar {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 1.25rem;
		max-width: 64rem;
		margin: 0 auto;
	}
	.brand {
		font-weight: 800;
		color: inherit;
		text-decoration: none;
	}
	.gem {
		color: var(--primary);
	}
	nav {
		margin-left: auto;
		display: flex;
		gap: 1rem;
		font-size: 0.95rem;
		white-space: nowrap;
	}
	.brand {
		white-space: nowrap;
	}
	@media (max-width: 480px) {
		nav {
			gap: 0.6rem;
			font-size: 0.8rem;
		}
	}
	a {
		color: var(--primary);
	}
	.landing {
		max-width: 64rem;
		margin: 0 auto;
		padding: 0 1.25rem 3rem;
		display: grid;
		gap: 3rem;
	}
	.hero {
		text-align: center;
		max-width: 44rem;
		margin: 2rem auto 0;
	}
	.lead {
		font-size: 1.15rem;
		color: var(--muted-fg);
	}
	.big {
		min-height: 3.25rem;
		padding: 0.75rem 1.75rem;
		font-size: 1.1rem;
		text-decoration: none;
	}
	.gems {
		font-size: 1.8rem;
		color: var(--primary);
		letter-spacing: 0.4rem;
	}
	.gems img {
		image-rendering: pixelated;
	}
	.gem {
		image-rendering: pixelated;
		vertical-align: -4px;
	}
	.steps,
	.features {
		list-style: none;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 1rem;
	}
	.steps li,
	.features li {
		background: var(--card);
		border: var(--bw2) solid var(--line);
		border-radius: var(--radius);
		padding: 1rem;
		display: grid;
		gap: 0.3rem;
	}
	.n {
		font-family: var(--font-px);
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: var(--primary);
		color: var(--primary-fg);
		font-weight: 800;
	}
	.ic {
		font-size: 1.6rem;
	}
	.features p,
	.steps .txt {
		color: var(--muted-fg);
		margin: 0;
	}
	details {
		border-bottom: var(--bw) solid var(--line);
		padding: 0.75rem 0;
	}
	summary {
		cursor: pointer;
		list-style: none;
	}
	summary h3 {
		display: inline;
		font-size: 1.05rem;
	}
	details p {
		margin: 0.5rem 0 0;
		color: var(--muted-fg);
	}
	.end {
		text-align: center;
	}
	.foot {
		text-align: center;
		padding: 1.5rem;
	}
</style>
