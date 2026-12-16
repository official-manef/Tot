<script lang="ts">
	import World from './World.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { app, type Stage } from '#lib/state/app.svelte.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	const resume = $derived(app.items.length > 0);
	const next: Stage = $derived(
		app.run ? 'fokus' : app.items.filter(x => x.active).length < 2 ? 'daftar' : app.decisions.length ? 'duel' : 'waktu'
	);
</script>

<section class="hero card">
	<World />
	<div class="intro">
		<h1>{resume ? (i18n.locale === 'id' ? 'Lanjut dari sini?' : 'Pick up where you left off?') : t('Semua terasa penting? Pilih satu dari dua.')}</h1>
		{#if resume}
			<p>{app.items.filter(x => x.active).length} {i18n.locale === 'id' ? 'tugas aktif' : 'active tasks'} · {app.decisions.length} {i18n.locale === 'id' ? 'pilihan' : 'choices'} · {app.xp} XP</p>
		{/if}
		<button class="btn primary" onclick={() => go(next)}>{resume ? t('Lanjutkan') : t('Langsung isi daftar')} →</button>
		{#if resume}<button class="btn" onclick={() => go('daftar')}>{t('Ubah daftar')}</button>{/if}
		<button class="btn ghost" onclick={() => go('kenal')}>{t('Mulai (±1 menit kenalan)')}</button>
		<p class="muted small">{t('Datamu tersimpan di browser ini. Masuk untuk menyinkron dan memakai AI.')}</p>
	</div>
</section>

<style>
	.hero {text-align:center;max-width:34rem;margin:0 auto;overflow:hidden;padding:0}
	.intro {padding:1.25rem;display:grid;gap:.85rem}
</style>
