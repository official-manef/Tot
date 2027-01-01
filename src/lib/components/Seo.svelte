<script lang="ts">
	import type { Locale } from '#lib/i18n/locale.ts';
	import { origin } from '#lib/seo/site.ts';

	let {
		locale,
		title,
		description,
		path,
		alternates,
		jsonld = [],
		type = 'website'
	}: {
		locale: Locale;
		title: string;
		description: string;
		path: string;
		alternates: Record<Locale, string>;
		jsonld?: object[];
		type?: 'website' | 'article';
	} = $props();

	const base = origin();
	const url = $derived(base + path);
	const image = `${base}/og.png`;
	// Escape "<" so JSON can never close the script element.
	const ld = $derived(jsonld.map((j) => JSON.stringify(j).replace(/</g, '\\u003c')));
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />
	<link rel="alternate" hreflang="id" href={base + alternates.id} />
	<link rel="alternate" hreflang="en" href={base + alternates.en} />
	<link rel="alternate" hreflang="x-default" href={base + alternates.id} />
	<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content={locale === 'en' ? 'Pick Priorities' : 'Pilih Prioritas'} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<meta property="og:image" content={image} />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:locale" content={locale === 'en' ? 'en_US' : 'id_ID'} />
	<meta property="og:locale:alternate" content={locale === 'en' ? 'id_ID' : 'en_US'} />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={image} />
	{#each ld as json, i (i)}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html `<script type="application/ld+json">${json}</` + 'script>'}
	{/each}
</svelte:head>
