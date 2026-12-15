<script lang="ts">
	import { t } from '#lib/i18n/i18n.svelte.ts';
	import { app, save, type Stage } from '#lib/state/app.svelte.ts';
	import { analyze, rt } from '#lib/state/runtime.svelte.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	const MINUTES = [1, 3, 5, 10, 15];
	const TOPS = [1, 3, 5];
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
	<div>
		<h2>{t('Berapa menit untuk menentukan prioritas?')}</h2>
		<p class="muted">
			{t('Makin lama, makin yakin urutannya. Mesin memilih pertanyaan yang paling banyak mengurangi keraguan, jadi waktu sedikit tetap dipakai sebaik-baiknya.')}
		</p>
	</div>
	<div class="chips big" role="radiogroup" aria-label={t('Menit')}>
		{#each MINUTES as m (m)}
			<button class="chip" role="radio" aria-checked={app.budgetS === m * 60} onclick={() => pickMinutes(m)}
				>{m} {t('menit')}</button
			>
		{/each}
	</div>

	<div>
		<h3>{t('Berapa yang mau difokuskan sekarang?')}</h3>
		<p class="muted small">{t('Batas kerja paralel. Tiga adalah titik aman untuk kebanyakan orang.')}</p>
		<div class="chips" role="radiogroup" aria-label={t('Jumlah fokus')}>
			{#each TOPS as tk (tk)}
				<button
					class="chip"
					role="radio"
					aria-checked={app.topK === tk}
					onclick={() => ((app.topK = tk), save())}>{tk} {t('teratas')}</button
				>
			{/each}
		</div>
	</div>

	{#if b}
		<div class="card est">
			<div class="big">±{b.planned}</div>
			<div>
				<b>{t('pertanyaan dalam {m} menit', { m: Math.round(app.budgetS / 60) })}</b>
				<p class="muted small">
					{t('{n} item. Urutan lengkap butuh ±{f} pertanyaan (≈{fm} menit); menentukan {k} teratas cukup ±{q} (≈{qm} menit).', { n, f: b.fullOrderQuestions, fm: minutesFor(b.fullOrderQuestions), k: app.topK, q: b.topKQuestions, qm: minutesFor(b.topKQuestions) })}
					{t('Estimasi menyesuaikan kecepatanmu menjawab.')}
				</p>
				<p class="verdict">→ {t(b.verdict)}</p>
			</div>
		</div>
	{/if}

	<div class="row">
		<button class="btn" onclick={() => go('daftar')}>{t('Kembali')}</button>
		<span class="spacer"></span>
		<button class="btn primary" disabled={n < 2} onclick={() => go('duel')}
			>{app.decisions.length ? 'Lanjut memilih' : 'Mulai memilih'}</button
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
</style>
