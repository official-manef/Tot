<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status} · {page.status === 404 ? 'Halaman tidak ditemukan' : 'Terjadi kesalahan'}</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<main class="error-page">
	<p class="code">{page.status}</p>
	<h1>{page.status === 404 ? 'Halaman tidak ditemukan / Page not found' : 'Terjadi kesalahan / Something went wrong'}</h1>
	<p>{page.status === 404 ? 'Tautan ini tidak ada atau sudah dipindahkan.' : 'Silakan coba lagi beberapa saat lagi.'}</p>
	<p><a href="/">Pilih Prioritas</a></p>
</main>

<style>
	.error-page {
		max-width: 36rem;
		margin: 0 auto;
		padding: 3rem 1.25rem;
		text-align: center;
	}
	.code {
		font-family: var(--font-px);
		font-size: 3rem;
		margin: 0;
	}
	h1 {
		font-size: 1.25rem;
	}
	a {
		color: var(--primary);
	}
</style>
