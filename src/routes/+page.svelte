<script lang="ts">
 import { appConfig } from '#lib/config/app.ts';
 
</script>
<svelte:head><title>{appConfig.name}</title><meta name="robots" content="noindex,nofollow" /></svelte:head>
<main><h1>{appConfig.name}</h1><a href="/api/backend/health">API health</a></main>
