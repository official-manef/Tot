<script lang="ts">
	import { t } from '#lib/i18n/i18n.svelte.ts';
	import { app, type Stage } from '#lib/state/app.svelte.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	const resume = $derived(app.items.length > 0);
	const next: Stage = $derived(
		app.run ? 'fokus' : app.decisions.length > 0 ? 'duel' : app.items.length > 1 ? 'waktu' : 'daftar'
	);
</script>

<section class="hero">
	<div class="gems" aria-hidden="true"><span>◆</span><span>◆</span><span>◆</span></div>
	<h1>{t('Semua terasa penting? Pilih satu dari dua.')}</h1>
	<p class="lead">
		{t('Jawab pertanyaan “ini atau itu”. Mesin hitung menyusun urutan prioritasmu, mengecek konsistensi tiap 5 jawaban, lalu mengatur blok fokus, jeda, minum, dan kapan ganti proyek.')}
	</p>
	<div class="row center">
		{#if resume}
			<button class="btn primary" onclick={() => go(next)}>{t('Lanjutkan')}</button>
			<button class="btn" onclick={() => go(app.onboardingIndex > 0 ? 'daftar' : 'kenal')}>{t('Ubah daftar')}</button>
		{:else}
			<button class="btn primary" onclick={() => go('kenal')}>{t('Mulai (±1 menit kenalan)')}</button>
			<button class="btn" onclick={() => go('daftar')}>{t('Langsung isi daftar')}</button>
		{/if}
	</div>
	<ul class="how">
		<li><b>{t('1. Kenali')}</b><span>{t('9 pertanyaan ketuk, tanpa mengetik.')}</span></li>
		<li><b>{t('2. Pilih')}</b><span>{t('Ini atau itu. Urutan bergerak langsung.')}</span></li>
		<li><b>{t('3. Fokus')}</b><span>{t('Pomodoro atau ritme lain, dengan aturan jeda yang jelas.')}</span></li>
	</ul>
	<p class="muted small">{t('Datamu tersimpan di browser ini. Masuk untuk menyinkron dan memakai AI.')}</p>
</section>

<style>
	.hero {
		text-align: center;
		max-width: 40rem;
		margin: 2rem auto 0;
	}
	.lead {
		font-size: 1.1rem;
		color: var(--muted-fg);
	}
	.center {
		justify-content: center;
		margin: 1.5rem 0;
	}
	.gems {
		font-size: 1.6rem;
		color: var(--primary);
		letter-spacing: 0.4rem;
		margin-bottom: 0.5rem;
	}
	.gems span {
		display: inline-block;
		animation: bob 2.4s ease-in-out infinite;
	}
	.gems span:nth-child(2) {
		animation-delay: 0.3s;
		color: var(--xp);
	}
	.gems span:nth-child(3) {
		animation-delay: 0.6s;
		color: var(--good);
	}
	@keyframes bob {
		50% {
			transform: translateY(-6px);
		}
	}
	.how {
		list-style: none;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
		gap: 0.75rem;
		text-align: left;
		margin: 2rem 0 1rem;
	}
	.how li {
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		padding: 0.9rem;
		display: grid;
		gap: 0.2rem;
	}
	.how span {
		color: var(--muted-fg);
		font-size: 0.9rem;
	}
</style>
