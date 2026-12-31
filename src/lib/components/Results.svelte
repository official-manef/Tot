<script lang="ts">
	import { tick } from 'svelte';
	import { mergeInput } from '#lib/content/results.ts';
	import { looksLikeTasks, explainImport, exceedsPasteLimit } from '#lib/content/tasks.ts';
	import More from './More.svelte';
	import Spark from './Spark.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { flip } from 'svelte/animate';
	import { tagLabel } from '#lib/content/tags.ts';
	import { app, itemById, save, type Stage } from '#lib/state/app.svelte.ts';
	import { analyze, rt } from '#lib/state/runtime.svelte.ts';
	import { BADGES } from '#lib/state/game.ts';
	import type { MergeResult } from '#lib/engine/types.ts';
	let { go, openImport }: { openImport:(text?:string)=>void; go: (s: Stage) => void } = $props();

	const a = $derived(rt.engine ? analyze({ checkpointsDone: 1e6 }) : null);
	const top = $derived(a ? a.ranking.slice(0, app.topK) : []);
	let copied = $state('');
	let mergeText = $state('');
	let merged = $state<MergeResult | null>(null);
	let mergeErr = $state('');
	let mergeTitles = $state.raw(new Map<string, string>());
	let outcome = $state<HTMLParagraphElement>();

	function markdown(): string {
		if (!a) return '';
		const d = new Date().toLocaleDateString(i18n.locale === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
		const lines = [
			`# ${t('Prioritas')} — ${d}`,
			'',
			t('Keyakinan {c}% · konsistensi {k}% · {n} jawaban.', { c: Math.floor(a.certainty * 100), k: Math.round(a.consistency * 100), n: app.decisions.length }),
			'',
			`## ${t('Fokus sekarang')}`,
			...top.map((r, i) => `${i + 1}. ${itemById(r.id)?.title}`),
			'',
			`## ${t('Urutan lengkap')}`,
			...a.ranking.map(
				(r) =>
					`${r.rank}. ${itemById(r.id)?.title} — ${t('skor')} ${Math.round(r.score)}, ${t('peringkat')} ${r.rankLo}–${r.rankHi}`
			),
			'',
			t('Dibuat dengan Pilih Prioritas (perbandingan berpasangan, Bradley–Terry–Davidson).')
		];
		return lines.join('\n');
	}

	function resultJson(): string {
		if (!a) return '{}';
		return JSON.stringify(
			{
				kind: 'pilih-prioritas/result',
				version: 2,
				date: new Date().toISOString(),
				ranking: a.ranking.map((r) => ({ id: r.id, title: itemById(r.id)?.title, score: Math.round(r.score) })),
				certainty: a.certainty,
				consistency: a.consistency
			},
			null,
			2
		);
	}

	function listJson(): string {
		return JSON.stringify(
			{
				kind: 'pilih-prioritas/list',
				items: app.items.filter((i) => i.active).map((i) => ({ title: i.title, tags: i.tags, durationMin:i.durationMin, routine:i.routine }))
			},
			null,
			2
		);
	}

	async function copy(text: string, label: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = label;
		} catch {
			copied = t('Gagal menyalin. Pilih teks lalu salin manual.');
		}
		setTimeout(() => (copied = ''), 2500);
	}

	async function pasteResults(event: ClipboardEvent & { currentTarget: HTMLTextAreaElement }) {
		const text = event.clipboardData?.getData('text/plain');
		if (!text || !exceedsPasteLimit(event.currentTarget, text)) return;
		event.preventDefault();
		merged = null;
		mergeErr = explainImport('size', i18n.locale === 'en');
		await tick();
		outcome?.scrollIntoView({ block: 'nearest' });
	}

	async function doMerge() {
		if (looksLikeTasks(mergeText) && !/"ranking"\s*:/.test(mergeText)) {
			openImport(mergeText);
			return;
		}
		mergeErr = '';
		merged = null;
		if (!rt.engine || !a) return;
		try {
			const mine = a.ranking.map(r => itemById(r.id)?.title ?? r.id);
			const { lists, titles } = mergeInput(mine, mergeText);
			merged = rt.engine.merge(lists);
			mergeTitles = titles;
		} catch (e) {
			const en = i18n.locale === 'en';
			mergeErr = e instanceof Error && e.message === 'size' ? explainImport('size', en)
				: en ? 'Paste complete results with unique task names, one JSON block per person.'
					: 'Tempel hasil lengkap dengan nama tugas yang berbeda, satu blok JSON per orang.';
		}
		await tick();
		outcome?.scrollIntoView({ block: 'nearest' });
	}

	function moreQuestions() {
		app.extra += 5;
		save();
		go('duel');
	}
</script>

{#if !a}
	<p class="muted">{t('Memuat…')}</p>
{:else}
	<section class="stack">
		<div class="row">
			<Spark celebrate size={60}/><h2>{t('Fokus sekarang')}</h2>
			<span class="spacer"></span>
			
		</div>

		<ol class="focus">
			{#each top as r, i (r.id)}
				<li class="card" style="--d:{i * 90}ms">
					<span class="medal">#{i + 1}</span>
					<div>
						<b>{itemById(r.id)?.title}</b>
						<div class="muted small">
							<span>{i18n.locale === 'id' ? 'Rentang peringkat 80%' : '80% rank interval'} · {r.rankLo}–{r.rankHi}</span>
							{#if a.ranking.length > app.topK}
								<br />{i18n.locale === 'id' ? 'Peluang masuk' : 'Chance of reaching'} top {app.topK} · {Math.round(r.pTop * 100)}%
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ol>

		<div class="row">
			<button class="btn primary" onclick={() => go('fokus')}>{t('Mulai fokus sekarang')}</button>
			{#if a.next.kind !== 'done' || (!a.budget.remaining && a.certainty < .9)}
				<button class="btn" onclick={moreQuestions}>{i18n.locale === 'id' ? 'Bandingkan lagi' : 'Compare again'}</button>
			{/if}
			<button class="btn" onclick={() => copy(markdown(), 'Markdown tersalin (siap ditempel ke NOW.md)')}
				>{t('Salin Markdown')}</button
			>
			{#if copied}<span class="muted small" role="status">{copied}</span>{/if}
		</div>

		{#if a.certainty < 0.6}
			<p class="note">
				{t('Urutan teratas belum mantap ({p}%). Beberapa item masih berdekatan. Tambah 5 pertanyaan, atau terima bahwa keduanya sama-sama layak dan pilih yang lebih ringan dimulai.', { p: Math.floor(a.certainty * 100) })}
			</p>
		{/if}

		<More title={i18n.locale==='id'?'Urutan, peluang, dan pola pilihan':'Ranking, probabilities and patterns'}>
		<div class="row">{#if a.ranking.length > app.topK}
				<span class="meter">{i18n.locale === 'id' ? 'Peluang tetap terpilih' : 'Selection probability'} · {Math.floor(a.certainty * 100)}%</span>
			{/if}
			<span class="meter" title={t('Jawaban tegas yang sejalan dengan urutan akhir')}
				>{t('Konsisten')} <b>{Math.round(a.consistency * 100)}%</b></span
			></div>
		<p class="muted small">{i18n.locale === 'id' ? 'Persentase ini memperkirakan peluang tugas yang sama tetap terpilih. Urutannya bisa berubah.' : 'Group probability measures whether the same tasks make the cut. Their order can change.'}</p>
		<div class="grid">
			<div class="card">
				<h3>{t('Urutan lengkap')}</h3>
				<ol class="full">
					{#each a.ranking as r (r.id)}
						<li animate:flip>
							<span class="rk">{r.rank}</span>
							<span class="nm">{itemById(r.id)?.title}</span>
							<span class="ci muted small" title={t('Rentang peringkat 80%')}
								>{r.rankLo === r.rankHi ? `#${r.rankLo}` : `#${r.rankLo}–${r.rankHi}`}</span
							>
							<span class="sb"><span style="width:{r.score}%"></span></span>
						</li>
					{/each}
				</ol>
				{#if app.items.some((i) => !i.active)}
					<p class="muted small">
						{i18n.locale === 'id' ? 'Ditunda atau dipecah' : 'Deferred or split'} {app.items
							.filter((i) => !i.active)
							.map((i) => i.title)
							.join(', ')}
					</p>
				{/if}
			</div>

			<div class="card">
				<h3>{t('Apa yang menggerakkan pilihanmu')}</h3>
				{#if a.drivers.length === 0}
					<p class="muted small">{t('Beri tag pada item untuk melihat pola ini.')}</p>
				{:else}
					<ul class="drivers">
						{#each a.drivers as d (d.tag)}
							<li>
								<span class="lbl">{tagLabel(d.tag)}</span>
								<span class="axis">
									<span
										class="fill"
										class:neg={d.revealed < 0}
										style="left:{d.revealed < 0 ? 50 + d.revealed * 50 : 50}%;width:{Math.abs(d.revealed) * 50}%"
									></span>
									{#if d.stated !== null}
										<span class="said" style="left:{50 + d.stated * 50}%" title={t('Yang kamu katakan di awal')}></span>
									{/if}
								</span>
							</li>
						{/each}
					</ul>
					<p class="muted small">{t('Batang = pola dari pilihanmu. Garis tipis = yang kamu katakan di awal.')}</p>
				{/if}
				<p class="muted small">
					{a.flips} jawaban berubah saat dicek ulang · {a.cycles.length} putaran pilihan tersisa · peluang seri ν={a.tieNu.toFixed(
						2
					)}
				</p>
			</div>
		</div>

		</More>
		<More title={i18n.locale==='id'?'Bagikan atau gabungkan daftar':'Share or merge lists'}>
		<div class="card stack">
			<h3>{t('Bagikan dan gabungkan')}</h3>
			<p class="muted small">
				{t('Kirim daftar ke orang lain supaya mereka menilai item yang sama di perangkatnya. Lalu tempel hasil mereka di sini untuk digabung (skor Borda + tingkat kesepakatan Kendall W).')}
			</p>
			<div class="row">
				<button class="btn small" onclick={() => copy(listJson(), i18n.locale === 'id' ? 'Daftar tersalin' : 'List copied')}>{t('Salin daftar (JSON)')}</button>
				<button class="btn small" onclick={() => copy(resultJson(), i18n.locale === 'id' ? 'Hasil tersalin' : 'Results copied')}>{t('Salin hasilku (JSON)')}</button>
			</div>
			<label class="field"
				>{t('Tempel hasil orang lain (boleh beberapa JSON berurutan)')}
				<textarea bind:value={mergeText} onpaste={pasteResults} oninput={() => { merged = null; mergeErr = ''; }}></textarea>
			</label>
			<div class="row"><button class="btn small" onclick={doMerge} disabled={!mergeText.trim()}>{t('Gabungkan')}</button></div>
			{#if mergeErr}<p bind:this={outcome} class="err small" role="alert">{mergeErr}</p>{/if}
			{#if merged}
				<p bind:this={outcome} role="status">
					<b>{t('Kesepakatan:')}</b>
					{merged.kendallW === null
						? t('belum bisa dihitung (item bersama kurang)')
						: `${Math.round(merged.kendallW * 100)}% (Kendall W, ${t('{n} item bersama', { n: merged.commonItems })})`}
				</p>
				<ol>
					{#each merged.items as m (m.id)}
						<li>
							{mergeTitles.get(m.id) ?? m.id} — {t('skor')} {Math.round(m.score)} · {m.voters} {i18n.locale === 'id' ? 'orang' : m.voters === 1 ? 'voter' : 'voters'}{m.spread > 0.3
								? ' · ' + t('pendapat terbelah')
								: ''}
						</li>
					{/each}
				</ol>
			{/if}
		</div>

		</More>
		{#if app.badges.length}
			<More title={t('Lencana')}>
			<div class="card">
				<h3>{t('Lencana')}</h3>
				<div class="chips">
					{#each BADGES.filter((b) => app.badges.includes(b.key)) as b (b.key)}
						<span class="chip" title={t(b.text)}>{b.icon} {t(b.title)}</span>
					{/each}
				</div>
			</div>
			</More>
		{/if}
	</section>
{/if}

<style>
	.meter {
		font-family: var(--font-px);
		background: var(--muted);
		border-radius: 999px;
		padding: 0.2rem 0.75rem;
		font-size: 0.9rem;
	}
	.focus {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.6rem;
	}
	.focus li {
		display: flex;
		gap: 0.8rem;
		align-items: center;
		animation: rise 450ms ease both;
		animation-delay: var(--d);
	}
	.focus li:first-child {
		border-color: var(--primary);
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(14px) scale(0.98);
		}
	}
	.medal {
		font: 700 1.55rem var(--font-px);
		flex: 0 0 auto;
		white-space: nowrap;
	}
	.note {
		background: color-mix(in srgb, var(--hi) 45%, var(--card));
		border-radius: var(--radius);
		padding: 0.75rem 1rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
		gap: 1rem;
	}
	.full {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.4rem;
	}
	.full li {
		display: grid;
		grid-template-columns: 1.6rem 1fr auto;
		gap: 0.1rem 0.5rem;
		align-items: center;
	}
	.rk {
		font-family: var(--font-px);
		font-weight: 800;
		color: var(--muted-fg);
	}
	.sb {
		grid-column: 2 / 4;
		height: 0.3rem;
		background: var(--muted);
		border-radius: 999px;
		overflow: hidden;
	}
	.sb span {
		display: block;
		height: 100%;
		background: var(--primary);
	}
	.drivers {
		list-style: none;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.drivers li {
		display: grid;
		grid-template-columns: 9rem 1fr;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.9rem;
	}
	.axis {
		position: relative;
		height: 0.7rem;
		background: var(--muted);
		border-radius: 999px;
	}
	.axis::after {
		content: '';
		position: absolute;
		left: 50%;
		top: -2px;
		bottom: -2px;
		width: 1px;
		background: var(--muted-fg);
	}
	.fill {
		position: absolute;
		top: 0;
		bottom: 0;
		background: var(--good);
		border-radius: 999px;
	}
	.fill.neg {
		background: var(--bad);
	}
	.said {
		position: absolute;
		top: -4px;
		bottom: -4px;
		width: 3px;
		background: var(--fg);
		border-radius: 2px;
	}
	.err {
		color: var(--bad);
	}

	.focus li:first-child {background:#fff4c9}
	@media(max-width:580px){.grid,.focus {grid-template-columns:minmax(0,1fr)}.row .primary {width:100%}}


	.focus li > div {min-width:0}
	.focus li b {font-size:1.15rem;line-height:1.3}
	.full li {grid-template-columns:1.6rem minmax(0,1fr) auto}
	.ci {white-space:nowrap}

@media(max-width:580px) {
		.stack {gap:.7rem}
		.focus {margin:0;max-height:32dvh;overflow-y:auto;padding:0 3px .5rem;scroll-padding:.5rem}
		.focus li {padding:.75rem}
		.row .btn {padding:.5rem .65rem;font-size:.95rem}
		.stack > .row:first-child :global(svg) {height:44px;width:44px}
	}
	@media(max-height:665px) and (max-width:580px) {
		.stack {gap:.5rem}
		.stack > .row:first-child :global(svg) {height:34px;width:34px}
		.row .btn {padding:.4rem .5rem;font-size:.86rem}
		.focus {max-height:25dvh}
	}
</style>
