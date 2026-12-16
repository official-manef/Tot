<script lang="ts">
	import More from './More.svelte';
	import Spark from './Spark.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { app, save, type Stage } from '#lib/state/app.svelte.ts';
	import { analyze, rt } from '#lib/state/runtime.svelte.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	const MINUTES = [1, 3, 5, 10, 15];
	const TOPS = $derived([1, 2, 3, 5].filter(k => k < n));
	$effect(() => {
		if (n >= 2 && !TOPS.includes(app.topK)) {
			app.topK = 1;
			save();
		}
	});
	const n = $derived(app.items.filter((i) => i.active).length);
	const preview = $derived(rt.engine ? analyze({ decisions: [], checkpointsDone: 0, extra: 0 }) : null);
	const b = $derived(preview?.budget);

	function minutesFor(q: number) {
		if (!b) return 0;
		return Math.ceil((q * b.estSecondsPerQuestion * 1.3) / 60);
	}

	function pickMinutes(m: number) {
		app.budgetS = m * 60;
		save();
	}
</script>

<section class="stack narrow">
	{#if n !== 2}
	<div>
		<h2>{i18n.locale === 'id' ? 'Berapa menit untuk mengurutkan tugas?' : 'How long can you spend sorting tasks?'}</h2>
		<p class="muted">{i18n.locale === 'id' ? 'Ini waktu untuk memilih prioritas. Durasi kerja diatur nanti.' : 'This is time to compare tasks. You’ll plan your work time after you see the results.'}</p>
	</div>
	<div class="chips big" role="radiogroup" aria-label={t('Menit')}>
		{#each MINUTES as m (m)}
			<button class="chip" role="radio" aria-checked={app.budgetS === m * 60} onclick={() => pickMinutes(m)}
				>{m} {t('menit')}</button
			>
		{/each}
	</div>

	<div>
		<h3>{i18n.locale==='id'?'Berapa tugas yang ingin kamu dahulukan?':'How many tasks do you want to tackle first?'}</h3>
		
		<div class="chips" role="radiogroup" aria-label={t('Jumlah fokus')}>
			{#each TOPS as tk (tk)}
				<button
					class="chip"
					role="radio"
					aria-checked={app.topK === tk}
					onclick={() => ((app.topK = tk), save())}>{tk} {i18n.locale==='id'?'tugas':tk===1?'task':'tasks'}</button
				>
			{/each}
		</div>
	</div>

	{:else}
		<h2>{i18n.locale === 'id' ? 'Mana yang kamu dahulukan?' : 'Which comes first?'}</h2>
	{/if}
	{#if n === 2}
		<div class="card est">
			<Spark size={56} />
			<div>
				<b>{i18n.locale === 'id' ? 'Cukup satu pilihan' : 'One choice is enough'}</b>
				<p class="muted small">{i18n.locale === 'id' ? 'Hasil langsung tersedia. Kamu bisa cek lagi kalau masih ragu.' : 'See results right away. Compare again if you’re unsure.'}</p>
			</div>
		</div>
	{:else if b}
		<More title={'±'+b.planned+(i18n.locale==='id'?' pertanyaan · Lihat estimasi':' questions · View estimate')}>
		<div class="card est">
			<div class="big"><Spark size={60}/>±{b.planned}</div>
			<div>
				<b>{i18n.locale === 'en' && app.budgetS === 60 ? 'questions in 1 minute' : t('pertanyaan dalam {m} menit', { m: Math.round(app.budgetS / 60) })}</b>
				<details class="muted small"><summary>{i18n.locale === 'id' ? 'Rincian estimasi' : 'Estimate details'}</summary>
					{t('{n} item. Urutan lengkap butuh ±{f} pertanyaan (≈{fm} menit); menentukan {k} teratas cukup ±{q} (≈{qm} menit).', { n, f: b.fullOrderQuestions, fm: minutesFor(b.fullOrderQuestions), k: app.topK, q: b.topKQuestions, qm: minutesFor(b.topKQuestions) })}
					{t('Estimasi menyesuaikan kecepatanmu menjawab.')}
				</details>
				<p class="verdict">→ {t(b.verdict)}</p>
			</div>
		</div>
		</More>
	{/if}

	<div class="row">
		<button class="btn" onclick={() => go('daftar')}>{t('Kembali')}</button>
		<span class="spacer"></span>
		<button class="btn primary" disabled={n < 2} onclick={() => go('duel')}
			>{i18n.locale === 'en' ? (app.decisions.length ? 'Resume' : 'Start choosing') : (app.decisions.length ? 'Lanjut memilih' : 'Mulai memilih')}</button
		>
	</div>
</section>

<style>
	.narrow {
		max-width: 42rem;
		margin: 0 auto;
	}
	.big .chip {
		min-height: 3rem;
		padding: 0 1.2rem;
		font-size: 1rem;
	}
	.est {
		display: flex;
		gap: 1rem;
		align-items: center;
	}
	.est .big {
		font-family: var(--font-px);
		font-size: 2.6rem;
		font-weight: 800;
		color: var(--primary);
		min-width: 5rem;
		text-align: center;
	}
	.verdict {
		font-weight: 700;
		margin: 0;
	}

	.est .big {display:grid;justify-items:center;font-size:1.8rem;min-width:4rem}
	.big .chip {flex:1; padding:.4rem; min-width:4.4rem}
	.verdict {font-size:.9rem}
	@media(max-width:430px){.row {gap:.5rem}.btn {padding-inline:.65rem}.est {padding:.8rem;gap:.65rem}}


	@media(max-width:560px) {
		.chips {display:grid; grid-template-columns:repeat(2,minmax(0,1fr))}
		.chips.big {grid-template-columns:repeat(3,minmax(0,1fr))}
		.chips.big .chip {min-width:0}
	}


	@media(max-width:560px) {
		.narrow {gap:.8rem}
		.narrow p {margin:0}
		.narrow h2,.narrow h3 {margin:0 0 .4rem}
		.narrow .big .chip {font-size:.95rem;min-height:44px}
		.est {padding:.75rem}
		.est summary {padding:.55rem 0}
	}
	@media(max-width:560px) and (max-height:740px) {
		.narrow {gap:.55rem}
		.narrow h2 {font-size:1.22rem}
		.narrow p {font-size:.9rem}
		.narrow .chips:not(.big) {grid-template-columns:repeat(4,minmax(0,1fr));gap:.35rem}
		.narrow .chips:not(.big) .chip {padding:.25rem;font-size:.82rem}
		.est .big :global(svg) {display:none}
	}
 
@media(max-width:560px) and (max-height:665px){
		.narrow h3 {font-size:1rem}
		.narrow .row .btn {font-size:.91rem}
		.narrow .chips.big {gap:.35rem}
		.narrow h2 {font-size:1.15rem}
	}
</style>
