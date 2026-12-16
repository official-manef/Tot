<script lang="ts">
	import More from './More.svelte';
	import type { Locale } from '#lib/i18n/locale.ts';
	import { HOME_PATH, HOW_PATH, LANDING } from '#lib/seo/copy.ts';
	import { BRAND, origin, PUBLISHER } from '#lib/seo/site.ts';
	import World from './World.svelte';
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
	<nav class="desktop-nav">
		<a href={HOW_PATH[locale]}>{c.learnMore}</a>
		<a href={HOME_PATH[other]} hreflang={other} lang={other} onclick={() => remember(other)}>{c.switchLang}</a>
	</nav>
</header>

<main class="landing">
	<section class="hero">
		<div class="scene"><World /></div>
		<div class="intro">
			<h1>{locale === 'id' ? 'Mana duluan?' : 'What comes first?'}</h1>
			<p class="lead">{locale === 'id' ? 'Tulis dua tugas. Pilih satu yang lebih penting. Mulai fokus.' : 'List two tasks. Pick the one that matters more. Start a focus session.'}</p>
			<p><a class="btn primary big" href="/app?start=list" onclick={() => remember(locale)}>{locale === 'id' ? 'Mulai memilih' : 'Start choosing'} <span aria-hidden="true">→</span></a></p>
			<p class="muted small">{c.ctaNote}</p>
		</div>
	</section>

	<More title={locale==='id'?'Cara kerja dan pertanyaan umum':'How it works and FAQs'}>
	<nav class="mobile-nav">
		<a href={HOW_PATH[locale]}>{c.learnMore}</a>
		<a href={HOME_PATH[other]} hreflang={other} lang={other} onclick={()=>remember(other)}>{c.switchLang}</a>
	</nav>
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
	</More>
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

	.hero { max-width:none; display:grid; grid-template-columns:1.2fr 1fr; align-items:center; gap:clamp(1rem,4vw,3rem); text-align:left; margin:2.5rem 0 1rem; }
	.scene { border:3px solid var(--line); border-radius:24px; box-shadow:0 6px var(--line); overflow:hidden }
	.intro h1 {font-size:clamp(2.1rem,4.8vw,3.6rem);line-height:1}
	.intro .big {margin-top:.5rem;min-width:75%;color:white}
	.brand {color:var(--fg)}
	nav a {min-height:44px;display:flex;align-items:center;font-weight:600}
	.steps li {box-shadow:var(--shadow-sm);padding:1.25rem}
	.steps b {font-size:1.16rem}
	@media(max-width:760px) {
		.bar {padding:.5rem 1rem;flex-wrap:wrap;gap:0 .35rem}
		.landing {padding:0 1rem 3rem;gap:2rem;max-width:32rem}
		.hero {grid-template-columns:1fr;text-align:center;margin:.5rem 0 0;gap:1.6rem}
		.intro .big {width:100%}
		.lead {font-size:1.05rem}
		.steps li {grid-template-columns:auto 1fr;column-gap:1rem}
		.steps .n {grid-row:span 2}
		nav {white-space:normal}
	}


	@media(max-width:960px){
		.landing {gap:1rem;padding-bottom:1rem;max-width:32rem}
		.bar {max-width:32rem}
		.hero {margin-top:0;gap:1rem;grid-template-columns:1fr;text-align:center}
		.scene {width:min(100%,49dvh);margin:auto}
		.intro h1 {font-size:clamp(1.8rem,6vw,2.5rem)}
		.foot {padding:.5rem 1rem}
		nav a {min-height:44px}
	}


	.mobile-nav {display:none}
	@media(max-width:960px){
		.desktop-nav {display:none}
		.mobile-nav {display:flex;flex-wrap:wrap;justify-content:space-between;font-size:1rem}
		.bar {height:52px;justify-content:center}
		.landing {min-height:calc(100dvh - 98px - env(safe-area-inset-top) - env(safe-area-inset-bottom));grid-template-rows:1fr auto;align-items:center}
		.hero {margin-block:auto}
		.landing .scene {width:min(100%,50dvh)}
		.intro .lead {margin:.45rem 0}
		.intro p {margin:.6rem 0}
		.foot {margin:0}
	}
	@media(max-height:675px) and (max-width:960px) {
		.landing {gap:.7rem;padding-bottom:.5rem}
		.landing .scene {width:min(90%,38dvh)}
		.hero {gap:.65rem}
		.intro p {margin:.3rem 0}
		.intro .big {margin-top:.25rem}
	}
 
</style>
