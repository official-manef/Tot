<script lang="ts">
	import { appConfig } from '#lib/config/app.ts';
	import App from '#lib/components/App.svelte';
</script>

<svelte:head>
	<title>{appConfig.name}</title>
	<meta name="description" content={appConfig.description} />
	<meta name="robots" content="noindex,nofollow" />
	<meta name="theme-color" content="#5b3fd6" />
</svelte:head>

<App />
