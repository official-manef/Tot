<script lang="ts">
	import More from './More.svelte';
	import Sheet from './Sheet.svelte';
	import Spark from './Spark.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { flip } from 'svelte/animate';
	import { scale } from 'svelte/transition';
	import type { Outcome } from '#lib/engine/types.ts';
	import { tagLabel } from '#lib/content/tags.ts';
	import { hasDuplicateTask } from '#lib/content/tasks.ts';
	import { pickQuote, type Tone } from '#lib/content/quotes.ts';
	import { ai, app, itemById, save, uid, type Stage } from '#lib/state/app.svelte.ts';
	import { analyze, rt, toneFor } from '#lib/state/runtime.svelte.ts';
	import { XP, award, gain, saveAnswer } from '#lib/state/game.ts';
	import { aiReady, splitItem } from '#lib/ai/byok.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	const a = $derived(rt.engine ? analyze() : null);
	const card = $derived(a?.next);
	const cardKey = $derived(card ? JSON.stringify(card) + app.decisions.length : '');
	const isCheckpoint = $derived(card ? card.kind !== 'duel' && card.kind !== 'done' : false);

	let shownAt = 0;
	let lockedUntil = 0;
	const pairOnly = $derived(a?.ranking.length === 2);
	const last = $derived(app.decisions.at(-1));
	const reviewing = $derived(pairOnly && app.pendingPair && card?.kind === 'duel' && last &&
		((last.a === card.a && last.b === card.b) || (last.b === card.a && last.a === card.b)));
	function compareAgain() {
		app.pendingPair = false;
		save();
		shownAt = performance.now();
		lockedUntil = shownAt + 240;
	}
	$effect(()=>{
		const watcher = new MutationObserver(visibility);
		watcher.observe(document.body,{attributes:true,attributeFilter:['open'],subtree:true,childList:true});
		return ()=>watcher.disconnect();
	});
	let pausedAt: number | null = null;
	const allIncluded = $derived((a?.ranking.length ?? 0) <= app.topK);
	const english = $derived(i18n.locale === 'en');
	function visibility() {
		const now = performance.now();
		if (document.hidden || document.querySelector('dialog[open]')) pausedAt ??= now;
		else if (pausedAt !== null) {
			shownAt += now - pausedAt;
			pausedAt = null;
		}
	}
	let picked = $state<Outcome | null>(null);
	let moves = $state<Record<string, number>>({});
	let prev: Record<string, number> = {};
	let breath = $state<{ tone: Tone; quote: string } | null>(null);
	let clarify = $state<string | null>(null);
	let renameText = $state('');
	let parts = $state(['', '']);
	let aiBusy = $state(false);
	let aiErr = $state('');

	$effect(() => {
		void cardKey;
		shownAt = performance.now();
		pausedAt = document.hidden || document.querySelector('dialog[open]') ? shownAt : null;
		picked = null;
	});

	$effect(() => {
		if (!a) return;
		const next: Record<string, number> = {};
		const mv: Record<string, number> = {};
		for (const r of a.ranking) {
			next[r.id] = r.rank;
			if (prev[r.id] !== undefined && prev[r.id] !== r.rank) mv[r.id] = prev[r.id] - r.rank;
		}
		prev = next;
		moves = mv;
	});

	$effect(() => {
		if (isCheckpoint) {
			const t = toneFor('jeda');
			breath = { tone: t.tone, quote: pickQuote(t.tone) };
		}
	});

	function answer(outcome: Outcome) {
		if (document.querySelector('dialog[open]') || reviewing || performance.now() < lockedUntil || document.hidden || !card || picked || !('a' in card) || !('b' in card)) return;
		picked = outcome;
		app.pendingPair = pairOnly;
		lockedUntil = performance.now() + 240;
		const rtMs = Math.round(performance.now() - shownAt);
		const kind = card.kind === 'duel' ? 'duel' : 'probe';
		const c = card;
		const previous = app.rewardedAnswers ?? app.decisions.length;
		const badges: string[] = [];
		let points = 0;
		app.decisions.push({ a: c.a, b: c.b, outcome, rtMs, kind });
		if (kind === 'probe') {
			app.checkpointsDone += 1;
			if (c.kind === 'cycle') badges.push('pelurus');
		}
		if (app.decisions.length > previous) {
			app.rewardedAnswers = app.decisions.length;
			points = kind === 'probe' ? XP.checkpoint : XP.duel;
		}
		clarify = null;
		if (app.decisions.length === 1) badges.push('pertama');
		saveAnswer(points, badges);
	}


	function undo() {
		app.pendingPair = false;
		app.rewardedAnswers ??= app.decisions.length;
		const last = app.decisions.pop();
		if (last?.kind === 'probe') app.checkpointsDone = Math.max(0, app.checkpointsDone - 1);
		save();
	}

	function valuesAnswer(keepStated: boolean) {
		if (card?.kind !== 'values') return;
		const { statedWinner: w, statedLoser: l } = card;
		app.values = app.values.filter((v) => !(v.winner === w && v.loser === l));
		app.values.push(keepStated ? { winner: w, loser: l, confirmed: true } : { winner: l, loser: w, confirmed: true });
		app.askedValues.push(`${w}>${l}`, `${l}>${w}`);
		app.checkpointsDone += 1;
		saveAnswer(XP.checkpoint, ['nilai']);
	}

	function confirmTop(ok: boolean) {
		app.checkpointsDone += 1;
		if (!ok) app.extra += 5;
		saveAnswer(XP.checkpoint, a && a.consistency >= 0.9 && app.decisions.length >= 10 ? ['jujur'] : []);
	}

	function finish() {
		if (reviewing && performance.now() < lockedUntil) return;
		app.pendingPair = false;
		award('tuntas');
		if (a && a.consistency >= 0.9 && app.decisions.length >= 10) award('jujur');
		if (app.decisions.length && !app.rankingRewarded) {
			app.rankingRewarded = true;
			gain(XP.finishRanking);
		}
		go('hasil');
	}

	function more() {
		app.extra += 5;
		save();
	}

	function defer(id: string) {
		const it = itemById(id);
		if (!it) return;
		it.active = false;
		app.deferrals += 1;
		clarify = null;
		if (app.items.filter(x => x.active).length < 2) {
			go('daftar');
			return;
		}
		save();
	}

	function rename(id: string) {
		const it = itemById(id);
		const t = renameText.trim().slice(0, 120);
		if (hasDuplicateTask(app.items, [t], id)) {
			aiErr = english ? 'Already listed' : 'Nama tugas sudah ada';
			return;
		}
		if (it && t) it.title = t;
		clarify = null;
		save();
	}

	function split(id: string) {
		const it = itemById(id);
		const ps = parts.map((p) => p.trim().slice(0, 120)).filter(Boolean);
		if (!it || ps.length < 2 || app.run?.itemId === id) return;
		if (hasDuplicateTask(app.items, ps, id)) {
			aiErr = english ? 'Give each task a unique name.' : 'Gunakan nama yang berbeda untuk setiap tugas.';
			return;
		}
		if (app.items.length + ps.length > 60) {
			aiErr = english ? 'This split exceeds the 60-task limit.' : 'Hasil pemecahan melebihi batas 60 tugas.';
			return;
		}
		it.active = false;
		for (const p of ps) app.items.push({ id: uid(), title: p, tags: [...it.tags], active: true });
		clarify = null;
		parts = ['', ''];
		save();
	}

	async function aiSplit(id: string) {
		const it = itemById(id);
		if (!it) return;
		aiBusy = true;
		aiErr = '';
		try {
			const ps = await splitItem(ai, it.title);
			parts = [...ps];
		} catch (e) {
			aiErr = e instanceof Error ? e.message : String(e);
		} finally {
			aiBusy = false;
		}
	}

	function openClarify(id: string) {
		clarify = clarify === id ? null : id;
		
		renameText = itemById(id)?.title ?? '';
		parts = ['', ''];
		aiErr = '';
	}

	function onkey(e: KeyboardEvent) {
		if (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]')) return;
		if (performance.now() < lockedUntil || !card || e.repeat || e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || clarify || document.querySelector('dialog[open]')) return;
		if ((e.key === 'z' || e.key === 'Backspace') && app.decisions.length) {
			e.preventDefault();
			undo();
		} else if (!reviewing && (card.kind === 'duel' || card.kind === 'recheck' || card.kind === 'cycle')) {
			if (e.key === 'ArrowLeft') answer('a');
			else if (e.key === 'ArrowRight') answer('b');
			else if (e.key === 'ArrowDown' || e.key === '=') answer('tie');
			else return;
			e.preventDefault();
		}
	}

	const progress = $derived(reviewing || card?.kind === 'done' ? 1 : a ? Math.min(1, a.budget.asked / Math.max(1, a.budget.planned)) : 0);
</script>

<svelte:window onkeydown={onkey} />
<svelte:document onvisibilitychange={visibility} />

{#if !a || !card}
	<p class="muted">{t('Memuat mesin hitung…')}</p>
{:else}
	<div class="layout">
		<section class="arena">
			<div class="meta row">
				<span class="pill">{english ? 'Choices' : 'Pilihan'} · {a.budget.asked}</span>
				{#if card.kind === 'duel' && !pairOnly}<span class="muted small">{english ? 'Next check' : 'Cek berikut'} · {5 - a.budget.asked % 5}</span>{/if}
				<span class="spacer"></span>
				<button class="btn ghost small" onclick={undo} disabled={!app.decisions.length}>{t('↶ Batal')}</button>
			</div>
			<div class="track" aria-hidden="true">
				<span style="width:{progress * 100}%"></span>
				{#each Array.from({ length: Math.max(0, Math.floor(a.budget.planned / 5)) }) as _, k (k)}
					<i style="left:{(((k + 1) * 5) / Math.max(1, a.budget.planned)) * 100}%"></i>
				{/each}
			</div>

			{#key cardKey}
				<div class="round">
					{#if reviewing}
						<div class="card done">
							<div class="trophy"><Spark size={96} celebrate /></div>
							<h2>{english ? 'Choice saved!' : 'Pilihan tersimpan!'}</h2>
							<p>{app.decisions.at(-1)?.outcome === 'tie'
								? (english ? 'You marked a tie. The order is tentative.' : 'Kamu memilih seri. Urutannya masih sementara.')
								: (english ? 'See your ranking now, or compare these two again.' : 'Lihat hasil sekarang atau bandingkan keduanya sekali lagi.')}</p>
							<div class="row center">
								<button class="btn primary" onclick={finish}>{t('Lihat hasil')}</button>
								<button class="btn" onclick={compareAgain}>{english ? 'Check again' : 'Cek lagi'}</button>
							</div>
						</div>
					{:else if card.kind === 'done'}
						<div class="card done" in:scale>
							<div class="trophy"><Spark celebrate size={102}/></div>
							<h2>{t('Selesai.')}</h2>
							<p>{allIncluded && a.ranking.length >= 2 ? (english ? 'All tasks fit your selection. Review their order.' : 'Semua tugas masuk pilihanmu. Cek lagi urutannya.') : t(card.reason)}</p>
							<div class="row center">
								<button class="btn primary" onclick={finish}>{t('Lihat hasil')}</button>
								{#if !a.budget.remaining && a.certainty < .9}
									<button class="btn" onclick={more}>{t('Tanya 5 lagi')}</button>
								{:else}
									<button class="btn" onclick={() => go('waktu')}>{t('Waktu')}</button>
								{/if}
							</div>
						</div>
					{:else}
						{#if isCheckpoint}
							<div class="checkpoint">
								<div class="cp-head">
									<Spark celebrate size={52}/>
									<span class="badge">{t('Jeda verifikasi')} #{app.checkpointsDone + 1}</span>
									<span class="muted small">+{XP.checkpoint} XP</span>
								</div>
								{#if breath}<p class="quote q-{breath.tone}">“{t(breath.quote)}”</p>{/if}
								<p class="reason">
									{#if card.kind === 'values'}
										{t('Di awal kamu bilang {w} lebih utama dari {l}, tapi pilihanmu sejauh ini condong ke {l}. Mana yang mau dipakai?', { w: tagLabel(card.statedWinner), l: tagLabel(card.statedLoser) })}
									{:else}
										{t(card.reason)}
									{/if}
								</p>
								{#if card.kind === 'cycle'}
									<p class="muted small">
										{t('Putaran:')} {card.cycle.map((id) => itemById(id)?.title ?? id).join(' → ')} → {itemById(card.cycle[0])
											?.title}
									</p>
								{/if}
							</div>
						{:else}
							<div class="prompt"><Spark size={56}/><p class="ask">{t('Mana yang lebih penting')} <b>{t('sekarang')}</b>?</p></div>
							
						{/if}

						{#if card.kind === 'duel' || card.kind === 'recheck' || card.kind === 'cycle'}
							{@const A = itemById(card.a)}
							{@const B = itemById(card.b)}
							<div class="pair">
								{#each [{ it: A, o: 'a' as const, k: '←' }, { it: B, o: 'b' as const, k: '→' }] as side (side.o)}
									<div class="side">
										<button
											class="pick"
											class:win={picked === side.o}
											class:lose={picked && picked !== side.o && picked !== 'tie'}
											onclick={() => answer(side.o)}
										>
											<span class="t">{side.it?.title}</span>
											{#if side.it?.tags.length}
												<span class="tg">{side.it.tags.map(tagLabel).join(' · ')}</span>
											{/if}
											<kbd>{side.k}</kbd>
										</button>
										{#if card.kind === 'duel' && side.it}
											<button class="clar" aria-expanded={clarify === side.it.id} onclick={() => openClarify(side.it!.id)}>{t('Perlu diperjelas?')}</button>
										{/if}
									</div>
									{#if side.o === 'a'}<span class="vs">{t('VS')}</span>{/if}
								{/each}
							</div>
							<div class="row center">
								<button class="btn" class:win={picked === 'tie'} onclick={() => answer('tie')}
									>{t('Sama penting')} <kbd>↓</kbd></button
								>
							</div>
						{:else if card.kind === 'values'}
							<div class="pair">
								<button class="pick" onclick={() => valuesAnswer(true)}>
									<span class="t">{t('Pegang nilaiku: {v} dulu', { v: tagLabel(card.statedWinner) })}</span>
									<span class="tg">{t('Urutan akan sedikit didorong ke arah nilai ini')}</span>
								</button>
								<span class="vs">{t('atau')}</span>
								<button class="pick" onclick={() => valuesAnswer(false)}>
									<span class="t">{t('Pilihanku benar: {v} dulu', { v: tagLabel(card.statedLoser) })}</span>
									<span class="tg">{t('Nilai awal diperbarui sesuai pilihanmu')}</span>
								</button>
							</div>
						{:else if card.kind === 'confirm'}
							<ol class="top">
								{#each card.top as id (id)}<li>{itemById(id)?.title}</li>{/each}
							</ol>
							<div class="row center">
								<button class="btn primary" onclick={() => confirmTop(true)}>{t('Ya, sudah pas')}</button>
								<button class="btn" onclick={() => confirmTop(false)}>{t('Belum, tanya 5 lagi')}</button>
							</div>
						{/if}

						{#if clarify}
							{@const it = itemById(clarify)}
							<Sheet title={english?'Edit or split task':'Ubah atau pecah tugas'} close={()=>clarify=null}>
								<div class="clarify">
								<p><b>{it?.title}</b>{t(': apa yang membuatnya sulit dipilih?')}</p>
								<div class="row">
									<button class="btn small" disabled={app.run?.itemId === clarify} onclick={() => defer(clarify!)}>{t('Tunda dulu')}</button>
									<span class="muted small">{t('atau ubah:')}</span>
									<input type="text" bind:value={renameText} aria-label={t('Nama baru')} />
									<button class="btn small" disabled={!renameText.trim()} onclick={() => rename(clarify!)}>{t('Simpan nama')}</button>
								</div>
								<div class="row">
									<span class="muted small">{t('Pecah jadi dua:')}</span>
									<input type="text" bind:value={parts[0]} placeholder={t('Bagian 1')} aria-label={t('Bagian 1')} />
									<input type="text" bind:value={parts[1]} placeholder={t('Bagian 2')} aria-label={t('Bagian 2')} />
									{#if aiReady(ai)}
										<button class="btn ghost small" disabled={aiBusy} onclick={() => aiSplit(clarify!)}
											>{aiBusy ? '…' : t('Saran AI')}</button
										>
									{/if}
									<button class="btn small" disabled={app.run?.itemId === clarify || parts.filter(p => p.trim()).length < 2} onclick={() => split(clarify!)}>{t('Pecah')}</button>
								</div>
								<button class="btn ghost small" onclick={() => (clarify = null)}>{english ? 'Close' : 'Tutup'}</button>
								{#if aiErr}<p class="err small" role="alert">{aiErr}</p>{/if}
							</div></Sheet>
						{/if}
					{/if}
				</div>
			{/key}
			{#if !reviewing && card.kind !== 'done'}<p class="muted small center-t keys">{t('Keyboard: ← kiri · → kanan · ↓ sama · Z batal')}</p>{/if}
		</section>

		<More title={english?'View live ranking':'Lihat urutan sementara'}>
		<aside class="live"  aria-label={t('Urutan sementara')}>
			<h3>{t('Urutan sementara')}</h3>
			{#if card.kind === 'duel' && !reviewing}<p class="muted small">{t(card.reason)}</p>{/if}
			{#if a.budget.asked > 0}
				<p class="muted small">
					{#if !allIncluded}{english ? 'Top group' : 'Kelompok teratas'} {Math.floor(a.certainty * 100)}% · {/if}
					{t('Konsisten')} {Math.round(a.consistency * 100)}%
				</p>
			{/if}
			<ol>
				{#each a.ranking as r (r.id)}
					<li animate:flip={{ duration: 450 }} class:top={r.rank <= app.topK}>
						<span class="rk">{r.rank}</span>
						<span class="nm">{itemById(r.id)?.title}</span>
						{#if moves[r.id]}
							{#key app.decisions.length}
								<span class="mv" class:up={moves[r.id] > 0} class:down={moves[r.id] < 0} in:scale
									>{moves[r.id] > 0 ? '▲' : '▼'}{Math.abs(moves[r.id])}</span
								>
							{/key}
						{/if}
						<span class="sb"><span style="width:{r.score}%"></span></span>
					</li>
				{/each}
			</ol>
			<p class="muted small">
				{#if !pairOnly && card.kind !== 'done'}{t('{r} pertanyaan tersisa dari rencana ±{m} menit.', { r: a.budget.remaining, m: Math.round(app.budgetS / 60) })}{/if}
			</p>
			{#if app.decisions.length >= 3 && card.kind !== 'done' && !reviewing}
				<button class="btn small" onclick={finish}>{t('Cukup, lihat hasil')}</button>
			{/if}
		</aside>
		</More>
	</div>
{/if}

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 18rem;
		gap: 1.25rem;
		align-items: start;
	}
	@media (max-width: 960px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
	.pill {
		font-family: var(--font-px);
		background: var(--surface);
		border: var(--bw2) solid var(--line);
		border-radius: 999px;
		padding: 0.15rem 0.65rem;
		font-size: 0.8rem;
		font-weight: 600;
	}
	.track {
		position: relative;
		height: 0.9rem;
		border: var(--bw2) solid var(--line);
		background: var(--surface);
		border-radius: 999px;
		margin: 0.6rem 0 1.25rem;
	}
	.track span {
		display: block;
		height: 100%;
		background: var(--primary);
		border-radius: 999px;
		transition: width 300ms ease;
	}
	.track i {
		position: absolute;
		top: 0;
		width: 3px;
		height: 100%;
		background: var(--line);
		border-radius: 2px;
	}
	.ask {
		text-align: center;
		font-size: 1.15rem;
		margin-bottom: 0.1rem;
	}
	.center-t {
		text-align: center;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		gap: 0.75rem;
		align-items: stretch;
		margin: 1rem 0;
	}
	.side {
		display: grid;
		gap: 0.3rem;
	}
	.vs {
		font-family: var(--font-px);
		align-self: center;
		font-weight: 900;
		color: var(--muted-fg);
		font-size: 0.85rem;
	}
	.pick {
		display: grid;
		gap: 0.5rem;
		align-content: center;
		min-height: 10rem;
		padding: 1.25rem;
		border-radius: 1.2rem;
		border: var(--bw) solid var(--line);
		background: var(--card);
		box-shadow: var(--shadow);
		text-align: center;
		transition:
			transform 160ms ease,
			border-color 160ms ease,
			opacity 200ms ease;
	}
	.pick:hover {
		transform: translateY(-3px) rotate(-0.4deg);
		border-color: var(--primary);
	}
	.pick .t {
		font-size: 1.15rem;
		font-weight: 700;
	}
	.pick .tg {
		color: var(--muted-fg);
		font-size: 0.85rem;
	}
	.pick.win,
	.btn.win {
		border-color: var(--good);
		transform: scale(1.04);
		background: var(--good-bg);
	}
	.pick.lose {
		opacity: 0.35;
		transform: scale(0.96);
	}
	kbd {
		font-family: inherit;
		font-size: 0.7rem;
		color: var(--muted-fg);
	}
	.clar {
		background: none;
		border: 0;
		color: var(--muted-fg);
		font-size: 0.8rem;
		text-decoration: underline;
		min-height: 2rem;
	}
	.center {
		justify-content: center;
	}
	.checkpoint {
		background: var(--primary-soft);
		border: var(--bw) solid var(--line);
		box-shadow: var(--shadow);
		border-radius: var(--radius);
		padding: 1rem 1.25rem;
		margin-bottom: 0.5rem;
	}
	.cp-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.badge {
		font-family: var(--font-px);
		font-weight: 800;
		font-size: 0.85rem;
	}
	.quote {
		font-size: 1.05rem;
		font-style: italic;
		margin: 0.6rem 0;
	}
	.q-tegas {
		font-weight: 700;
		font-style: normal;
	}
	.reason {
		margin: 0;
		font-weight: 600;
	}
	.top {
		font-size: 1.1rem;
		font-weight: 700;
		max-width: 28rem;
		margin: 1rem auto;
	}
	.done {
		text-align: center;
	}
	.trophy {
		font-size: 3rem;
		animation: pop 600ms ease;
	}
	@keyframes pop {
		0% {
			transform: scale(0.3) rotate(-20deg);
		}
		70% {
			transform: scale(1.15) rotate(6deg);
		}
	}
	.clarify {
		display: grid;
		gap: 0.6rem;
	}
	.clarify input {
		flex: 1;
		min-width: 8rem;
	}
	.err {
		color: var(--bad);
	}
	.keys {
		margin-top: 1rem;
	}
	.live {
		position: sticky;
		top: 4.5rem;
		background: var(--card);
		border: var(--bw2) solid var(--line);
		border-radius: var(--radius);
		padding: 1rem;
	}
	.live ol {
		list-style: none;
		padding: 0;
		margin: 0 0 0.75rem;
		display: grid;
		gap: 0.35rem;
	}
	.live li {
		display: grid;
		grid-template-columns: 1.6rem 1fr auto;
		align-items: center;
		gap: 0.15rem 0.4rem;
		padding: 0.35rem 0.5rem;
		border-radius: 0.6rem;
		font-size: 0.9rem;
	}
	.live li.top {
		background: var(--primary-soft);
		font-weight: 600;
	}
	.rk {
		font-family: var(--font-px);
		font-weight: 800;
		color: var(--muted-fg);
	}
	.nm {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.mv {
		font-size: 0.75rem;
		font-weight: 800;
		padding: 0 0.3rem;
		border-radius: 999px;
	}
	.mv.up {
		color: var(--good);
		animation: up 700ms ease;
	}
	.mv.down {
		color: var(--bad);
		animation: down 700ms ease;
	}
	@keyframes up {
		0% {
			transform: translateY(8px);
			opacity: 0;
		}
	}
	@keyframes down {
		0% {
			transform: translateY(-8px);
			opacity: 0;
		}
	}
	.sb {
		grid-column: 2 / 4;
		height: 0.25rem;
		background: var(--muted);
		border-radius: 999px;
		overflow: hidden;
	}
	.sb span {
		display: block;
		height: 100%;
		background: var(--primary);
		transition: width 450ms ease;
	}
	@media (max-width: 560px) {
		.pair {
			grid-template-columns: 1fr;
		}
		.vs {
			justify-self: center;
		}
		.pick {
			min-height: 6.5rem;
		}
		kbd,
		.keys {
			display: none;
		}
	}

	.trophy,.prompt {display:flex;align-items:center;justify-content:center;gap:.75rem}
	.prompt .ask {font-size:1.35rem;font-weight:600;line-height:1.15}
	.track {margin:.25rem 0 .85rem;height:.8rem}
	.track span {background:#22bc8b}
	.side {grid-template-rows:1fr auto;min-width:0}
	.pick {overflow-wrap:anywhere;min-width:0;box-shadow:0 5px var(--line), inset 0 -6px #ddd5f7}
	.pick .t {font-size:clamp(1.18rem,2.4vw,1.5rem);line-height:1.2}
	.vs {font-size:1rem;color:var(--fg);background:var(--hi);padding:.3rem;border-radius:50%;border:2px solid}
	.clar {min-height:44px}
	.cp-head {gap:.5rem}
	@media(max-width:560px){
		.pair {gap:.16rem;margin:.55rem 0}
		.pick {width:100%;min-height:5.9rem;padding:.85rem}
		.meta {gap:.25rem}
		.meta .small {font-size:.78rem}
		.ask {text-align:left}
		.vs {display:none}
		.checkpoint {padding:.75rem}
		.quote {font-size:.95rem}
	}
	@media (prefers-reduced-motion:no-preference) {
		.round {animation:deal .18s ease-out}
	}
	@keyframes deal {from{transform:translateY(6px);opacity:.45}}


	.clarify {scroll-margin-block:5rem 1rem}
	.clarify .row {display:grid;grid-template-columns:minmax(0,1fr);gap:.45rem}
	.clarify input {min-width:0; width:100%}
	.clarify .btn {min-height:44px}
	.clar[aria-expanded=true] {font-weight:700;color:var(--primary-2)}
	.live .nm {min-width:0;overflow-wrap:anywhere}


	@media(max-width:960px){
		kbd,.keys {display:none}
		.layout {grid-template-columns:minmax(0,1fr);gap:.85rem}
	}
	@media(max-width:960px) and (max-height:740px){
		.meta {gap:.18rem}
		.meta .btn {padding:.35rem .5rem}
		.meta .small {font-size:.8rem}
		.pick {min-height:clamp(60px,11dvh,82px);padding:.6rem}
		.pick .t {font-size:1.06rem}
		.prompt .ask {font-size:1.13rem;margin:0}
		.prompt :global(svg) {width:40px;height:40px}
		.track {margin:0 0 .5rem;height:.65rem}
		.pair {margin:.45rem 0 .2rem}
		.layout {gap:.55rem}
	}
	@media(min-width:561px) and (max-width:960px) and (max-height:500px){
		.layout {grid-template-columns:minmax(0,1fr) 10.5rem}
		.arena {position:relative}
		.prompt {margin-left:auto;width:55%;position:absolute;top:5px;right:0}
		.arena:has(.prompt) .meta {width:44%}
		.meta .muted {display:none}
		.prompt .ask {font-size:1rem}
		.prompt :global(svg) {display:none}
	}

</style>
