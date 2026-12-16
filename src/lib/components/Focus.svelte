<script lang="ts">
	import More from './More.svelte';
	import Spark from './Spark.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { onDestroy } from 'svelte';
	import { fly, scale } from 'svelte/transition';
	import { suggestion } from '#lib/content/suggestions.ts';
	import { pickQuote, type Tone } from '#lib/content/quotes.ts';
	import { ai, app, dayLog, itemById, save, type Stage } from '#lib/state/app.svelte.ts';
	import { analyze, nowHour, profileJson, rt, toneFor } from '#lib/state/runtime.svelte.ts';
	import { XP, addWater, award, gain } from '#lib/state/game.ts';
	import { aiReady, coach } from '#lib/ai/byok.ts';
	import Ring from './Ring.svelte';
	let { go }: { go: (s: Stage) => void } = $props();

	const a = $derived(rt.engine ? analyze({ checkpointsDone: 1e6 }) : null);
	const candidates = $derived(
		a
			? a.ranking.slice(0, app.topK).map((r) => ({ id: r.id, mu: r.mu, tags: itemById(r.id)?.tags ?? [] }))
			: []
	);
	const rhythms = $derived(rt.engine ? rt.engine.rhythms() : []);
	const preferred = $derived(app.profile.extra.rhythm || 'pomodoro');
	const recommended = $derived.by(() => {
		const first = app.profile.energy < 0.4 ? 'pemanasan' : preferred;
		const second = first === 'pomodoro' ? 'deep50' : 'pomodoro';
		return [first, second];
	});
	const rhythmKey = $derived(app.rhythm || recommended[0]);
	const plan = $derived(
		rt.engine && candidates.length
			? rt.engine.plan({
					ranking: candidates,
					profile: profileJson(),
					rhythm: rhythmKey,
					hour: nowHour(),
					minutesAvailable: app.minutesAvailable,
					topK: app.topK
				})
			: null
	);

	let now = $state(Date.now());
	const timer = setInterval(() => (now = Date.now()), 500);
	onDestroy(() => clearInterval(timer));

	let words = $state<{ tone: Tone; text: string; ai?: boolean } | null>(null);
	let aiBusy = $state(false);
	let summary = $state<string | null>(null);

	const run = $derived(app.run);
	const left = $derived(run ? Math.max(0, run.endsAt - now) : 0);
	const frac = $derived(run && run.phase !== 'ask' ? 1 - left / (run.minutes * 60000) : 0);
	const mmss = $derived(
		`${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`
	);

	function speak(context: string) {
		const t = toneFor(context);
		words = { tone: t.tone, text: pickQuote(t.tone) };
	}

	function chime() {
		try {
			const ctx = new AudioContext();
			[660, 880].forEach((f, i) => {
				const o = ctx.createOscillator();
				const g = ctx.createGain();
				o.frequency.value = f;
				g.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.18);
				g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.5);
				o.connect(g).connect(ctx.destination);
				o.start(ctx.currentTime + i * 0.18);
				o.stop(ctx.currentTime + i * 0.18 + 0.5);
			});
		} catch {
			// Audio blocked: the visual state still changes.
		}
		if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
			const body = app.run?.phase === 'ask' ? t('Blok fokus selesai.') : t('Jeda selesai.');
			void navigator.serviceWorker.getRegistration().then(reg => reg?.showNotification('TOT', {
				body, icon: '/icons/icon-192.png', tag: 'tot-focus'
			})).catch(() => { /* In-app timer and chime still work. */ });
		}
	}

	function startFocus(itemId: string, minutes: number, cyclesOnItem: number) {
		const t = Date.now();
		app.run = { itemId, phase: 'focus', startedAt: t, endsAt: t + minutes * 60000, minutes, cyclesOnItem };
		save();
		speak('mulai');
	}

	function begin() {
		const first = plan?.blocks.find((b) => b.kind === 'focus');
		if (!first?.itemId) return;
		summary = null;
		startFocus(first.itemId, first.minutes, 0);
	}

	function completeFocus(early = false) {
		if (!app.run || app.run.phase !== 'focus') return;
		const mins = early ? Math.min(app.run.minutes, Math.max(0, Math.round((Date.now() - app.run.startedAt) / 60000))) : app.run.minutes;
		const d = dayLog();
		if (mins > 0) d.cycles += 1;
		d.minutes += mins;
		app.run.phase = 'ask';
		if (mins > 0) {
			app.run.cyclesOnItem += 1;
			gain(early ? Math.ceil(XP.focus * mins / app.run.minutes) : XP.focus);
			award('fokus1');
		}
		if (d.cycles >= 4) award('fokus4');
		save();
		chime();
		speak('jeda');
	}

	function skipFocus() {
		if (!app.run) return;
		dayLog().skipped += 1;
		app.run.phase = 'ask';
		save();
		speak('gagal');
	}

	function feel(state: string) {
		if (!app.run || !rt.engine) return;
		const d = dayLog();
		const adv = rt.engine.onBreak({
			rhythm: rhythmKey,
			itemId: app.run.itemId,
			cyclesOnItem: app.run.cyclesOnItem,
			cyclesToday: d.cycles,
			minutesToday: d.minutes,
			hour: nowHour(),
			state,
			waterGlasses: d.water,
			candidates,
			profile: profileJson()
		});
		if (adv.action === 'selesai') {
			summary = adv.reason;
			app.run = null;
			save();
			speak('selesai');
			return;
		}
		const t = Date.now();
		app.run = {
			...app.run,
			phase: 'break',
			startedAt: t,
			endsAt: t + adv.breakMinutes * 60000,
			minutes: adv.breakMinutes,
			breakKind: adv.action === 'istirahat_panjang' ? 'long_break' : 'break',
			suggestions: adv.suggestions,
			reason: adv.reason,
			action: adv.action,
			nextItem: adv.nextItem,
			nextFocusMinutes: adv.nextFocusMinutes,
			lastState: state
		};
		save();
	}

	function nextBlock(tookBreak: boolean) {
		if (!app.run) return;
		if (tookBreak) {
			gain(XP.breakTaken);
			if (app.run.breakKind === 'long_break') award('jeda');
		}
		const next = app.run.nextItem ?? app.run.itemId;
		const same = next === app.run.itemId;
		startFocus(next, app.run.nextFocusMinutes ?? plan?.rhythm.focus ?? 25, same ? app.run.cyclesOnItem : 0);
	}

	function stop() {
		app.run = null;
		summary = t('Sesi dihentikan. Apa pun yang sudah selesai tetap terhitung.');
		save();
		speak('selesai');
	}

	$effect(() => {
		if (!run || left > 0) return;
		if (run.phase === 'focus') completeFocus();
		else if (run.phase === 'break' && !run.lastState?.endsWith('!')) {
			app.run!.lastState = (run.lastState ?? '') + '!';
			chime();
		}
	});

	async function aiWords() {
		if (!words) return;
		aiBusy = true;
		try {
			const focus = candidates.map((c) => itemById(c.id)?.title ?? '');
			const ctx = run?.phase === 'focus' ? 'mulai blok fokus' : 'kembali setelah jeda';
			words = { tone: words.tone, text: await coach(ai, words.tone, focus, ctx), ai: true };
		} catch (e) {
			words = { tone: words.tone, text: `AI gagal: ${e instanceof Error ? e.message : e}` };
		} finally {
			aiBusy = false;
		}
	}

	const today = $derived(app.days[new Date().toLocaleDateString('sv-SE')]);
	const fmt = (m: number) => {
		const at = new Date(Date.now() + m * 60000);
		return at.toLocaleTimeString(i18n.locale === 'en' ? 'en-US' : 'id-ID', { hour: '2-digit', minute: '2-digit' });
	};
</script>

{#if !a || !plan}
	<section class="stack narrow">
		<p class="muted">{t('Belum ada prioritas. Isi daftar dan jawab beberapa pertanyaan dulu.')}</p>
		<button class="btn primary" onclick={() => go('daftar')}>{t('Isi daftar')}</button>
	</section>
{:else if run}
	<section class="runner">
		{#if run.phase === 'focus'}
			<p class="muted small">{t('Blok fokus')} · {t(plan.rhythm.label)}{run.cyclesOnItem ? ` · ${t('blok ke-{n} untuk ini', { n: run.cyclesOnItem + 1 })}` : ''}</p>
			<h2 class="now">{itemById(run.itemId)?.title}</h2>
			<div class="ringwrap">
				<Ring value={frac} label={t('Sisa waktu {t}', { t: mmss })} />
				<div class="clock" aria-live="off">{mmss}</div>
			</div>
			<div class="row center">
				<button class="btn primary" onclick={() => completeFocus(true)}>{t('Selesai lebih cepat')}</button>
				<button class="btn" onclick={skipFocus}>{t('Lewati blok')}</button>
			</div>
			<p class="muted small">{t('Satu tab, satu tugas. Kalau ide lain muncul, catat dan kembali.')}</p>
		{:else if run.phase === 'ask'}
			<div class="cheer"><Spark size={96} celebrate/></div>
			<h2 class="now">{t('Blok selesai. Gimana rasanya?')}</h2>
			<p class="muted">{t('Jawabanmu menentukan: lanjut, ganti proyek, atau istirahat lebih lama.')}</p>
			<div class="feel">
				<button onclick={() => feel('flow')}><span>🌊</span>{t('Lagi enak')}</button>
				<button onclick={() => feel('ok')}><span>🙂</span>{t('Biasa saja')}</button>
				<button onclick={() => feel('jenuh')}><span>😮‍💨</span>{t('Jenuh')}</button>
				<button onclick={() => feel('capek')}><span>🥱</span>{t('Capek')}</button>
			</div>
		{:else}
			<p class="muted small">{run.breakKind === 'long_break' ? t('Jeda panjang') : t('Jeda')} · {run.minutes} {t('menit')}</p>
			<h2 class="now">{left > 0 ? t('Istirahat dulu') : t('Jeda selesai')}</h2>
			<div class="ringwrap small">
				<Ring value={frac} size={150} stroke={10} label={t('Sisa jeda {t}', { t: mmss })} />
				<div class="clock">{mmss}</div>
			</div>
			<p class="reason">{t(run.reason ?? '')}</p>
			<div class="sugs">
				{#each run.suggestions ?? [] as k (k)}
					{@const s = suggestion(k)}
					<div class="card sug" in:fly={{ y: 10 }}>
						<span class="ic">{s.icon}</span>
						<div>
							<b>{t(s.title)}</b>
							<p class="small muted">{t(s.text)}</p>
							{#if k === 'air'}<button class="btn small" onclick={addWater}>{t('+1 gelas')}</button>{/if}
						</div>
					</div>
				{/each}
			</div>
			<p>
				{t('Berikutnya:')}
				<b>{itemById(run.nextItem ?? run.itemId)?.title}</b>
				{#if run.action === 'ganti'}<span class="tag">{t('ganti proyek')}</span>{/if}
				· {run.nextFocusMinutes} menit
			</p>
			<div class="row center">
				<button class="btn primary" onclick={() => nextBlock(left === 0)}
					>{left > 0 ? t('Lewati jeda, mulai') : t('Mulai blok berikutnya')}</button
				>
				<button class="btn" onclick={stop}>{t('Selesai untuk hari ini')}</button>
			</div>
		{/if}

		{#if words}
			<blockquote class="q q-{words.tone}" in:scale>
				{t(words.text)}
				<footer class="small muted">
					{t('nada')} {t(words.tone)}{words.ai ? ' · AI' : ''}
					{#if aiReady(ai) && !words.ai}
						· <button class="link" disabled={aiBusy} onclick={aiWords}>{aiBusy ? '…' : t('dorongan personal (AI)')}</button>
					{/if}
				</footer>
			</blockquote>
		{/if}
		<p class="muted small">
			{t('Hari ini: {c} blok · {m} menit fokus', { c: today?.cycles ?? 0, m: today?.minutes ?? 0 })} · 💧 {today?.water ?? 0}/8
		</p>
	</section>
{:else}
	<section class="stack">
		{#if summary}
			<div class="card done" in:scale>
				<div class="big cheer"><Spark size={94} celebrate/></div>
				<p><b>{t(summary)}</b></p>
				<p class="muted">
					{t('Hari ini {c} blok, {m} menit fokus, {w} gelas air.', { c: today?.cycles ?? 0, m: today?.minutes ?? 0, w: today?.water ?? 0 })}
				</p>
				{#if words}<p class="q q-{words.tone}">{t(words.text)}</p>{/if}
			</div>
		{/if}
		<div>
			<h2>{t('Atur sesi fokus')}</h2>
			<p class="muted">{i18n.locale==='id'?'Pilih durasi kerja dan istirahat. Contoh 25/5 berarti fokus 25 menit, lalu jeda 5 menit.':'Choose work and rest intervals. For example, 25/5 means 25 minutes of focus and a 5-minute break.'}</p>
		</div>
		<div class="pair">
			{#each recommended as key (key)}
				{@const r = rhythms.find((x) => x.key === key)}
				{#if r}
					<button class="opt" aria-pressed={rhythmKey === key} onclick={() => ((app.rhythm = key), save())}>
						<b>{t(r.label)}</b><span class="small muted">{t(r.note)}</span>
					</button>
				{/if}
			{/each}
		</div>
		<details>
			<summary>{t('Ritme lain')}</summary>
			<div class="chips">
				{#each rhythms as r (r.key)}
					<button class="chip" aria-pressed={rhythmKey === r.key} title={t(r.note)} onclick={() => ((app.rhythm = r.key), save())}
						>{t(r.label)}</button
					>
				{/each}
			</div>
		</details>
		<div>
			<h3>{i18n.locale==='id'?'Berapa lama kamu bisa bekerja, termasuk jeda?':'How long can you work, including breaks?'}</h3>
			<div class="chips">
				{#each [30, 60, 120, 180, 240] as m (m)}
					<button class="chip" aria-pressed={app.minutesAvailable === m} onclick={() => ((app.minutesAvailable = m), save())}
						>{m < 60 ? `${m} ${t('menit')}` : `${m / 60} ${t('jam')}`}</button
					>
				{/each}
			</div>
		</div>

		<div class="row plan-actions">
			<button class="btn" onclick={() => go('hasil')}>{t('Kembali ke hasil')}</button>
			<span class="spacer"></span>
			<button class="btn primary" disabled={!plan.blocks.some(b => b.kind === 'focus')} onclick={begin}>{t('Mulai blok pertama')}</button>
		</div>
		<More title={i18n.locale==='id'?'Lihat jadwal fokus dan jeda':'View focus and break schedule'}>
		<div class="card">
			<h3>{t('Rencana')}</h3>
			{#each plan.notes as n (n)}<p class="note small">{t(n)}</p>{/each}
			<ol class="timeline">
				{#each plan.blocks as b, i (i)}
					<li class={b.kind}>
						<span class="time">{fmt(b.startMin)}</span>
						<span class="what">
							{#if b.kind === 'focus'}
								<b>{itemById(b.itemId)?.title}</b> · {b.minutes} {t('mnt')}
								<span class="small muted">— {t(b.reason)}</span>
							{:else}
								{b.kind === 'long_break' ? t('Jeda panjang') : t('Jeda')} {b.minutes} {t('mnt')} ·
								{b.suggestions.map((k) => suggestion(k).icon + ' ' + t(suggestion(k).title)).join(', ')}
							{/if}
						</span>
					</li>
				{/each}
			</ol>
			<p class="muted small">
				{t('Pembagian waktu:')} {plan.shares
					.map((s) => `${itemById(s.id)?.title} ${Math.round(s.share * 100)}%`)
					.join(' · ')}. {t('Rencana menyesuaikan jawabanmu setelah tiap blok.')}
			</p>
		</div>
		</More>
	</section>
{/if}

<style>
	.narrow {
		max-width: 40rem;
		margin: 0 auto;
	}
	.runner {
		max-width: 40rem;
		margin: 0 auto;
		text-align: center;
		display: grid;
		gap: 0.75rem;
		justify-items: center;
	}
	.now {
		font-size: 1.5rem;
	}
	.ringwrap {
		position: relative;
		display: grid;
		place-items: center;
	}
	.clock {
		font-family: var(--font-px);
		position: absolute;
		font-size: 2.6rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.ringwrap.small .clock {
		font-size: 1.6rem;
	}
	.center {
		justify-content: center;
	}
	.feel {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.6rem;
		width: 100%;
	}
	.feel button {
		display: grid;
		gap: 0.3rem;
		place-items: center;
		min-height: 6rem;
		border-radius: 1rem;
		border: var(--bw) solid var(--line);
		background: var(--card);
		font-weight: 700;
		transition: transform 140ms ease;
	}
	.feel button:hover {
		transform: translateY(-3px);
		border-color: var(--primary);
	}
	.feel span {
		font-size: 1.8rem;
	}
	@media (max-width: 520px) {
		.feel {
			grid-template-columns: 1fr 1fr;
		}
	}
	.reason {
		font-weight: 600;
	}
	.sugs {
		display: grid;
		gap: 0.5rem;
		width: 100%;
		text-align: left;
	}
	.sug {
		display: flex;
		gap: 0.75rem;
		padding: 0.8rem;
	}
	.sug p {
		margin: 0.2rem 0 0.4rem;
	}
	.ic {
		font-size: 1.6rem;
	}
	.tag {
		background: var(--primary-soft);
		border-radius: 999px;
		padding: 0 0.5rem;
		font-size: 0.8rem;
	}
	.q {
		margin: 0.5rem 0;
		font-size: 1.05rem;
		font-style: italic;
		max-width: 34rem;
	}
	.q-tegas {
		font-style: normal;
		font-weight: 700;
	}
	.link {
		background: none;
		border: 0;
		text-decoration: underline;
		color: inherit;
		padding: 0;
	}
	.done {
		text-align: center;
	}
	.big {
		font-size: 2.5rem;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.opt {
		display: grid;
		gap: 0.3rem;
		text-align: left;
		padding: 1rem;
		border-radius: var(--radius);
		border: var(--bw) solid var(--line);
		background: var(--card);
		min-height: 6rem;
	}
	.opt[aria-pressed='true'] {
		border-color: var(--primary);
		background: var(--primary-soft);
	}
	details summary {
		cursor: pointer;
		color: var(--muted-fg);
		margin-bottom: 0.5rem;
	}
	.note {
		background: color-mix(in srgb, var(--hi) 45%, var(--card));
		border-radius: 0.6rem;
		padding: 0.5rem 0.75rem;
	}
	.timeline {
		list-style: none;
		padding: 0;
		margin: 0 0 0.75rem;
		display: grid;
		gap: 0.25rem;
	}
	.timeline li {
		display: grid;
		grid-template-columns: 3.5rem 1fr;
		gap: 0.5rem;
		padding: 0.35rem 0.5rem;
		border-left: 3px solid var(--primary);
		font-size: 0.92rem;
	}
	.timeline li.break,
	.timeline li.long_break {
		border-left-color: var(--good);
		color: var(--muted-fg);
	}
	.time {
		font-variant-numeric: tabular-nums;
		color: var(--muted-fg);
	}

	.cheer {display:grid;place-items:center}
	.runner {background:var(--card);border:var(--bw) solid var(--line);border-radius:24px;box-shadow:var(--shadow);padding:clamp(.75rem,3vw,2rem)}
	.ringwrap {max-width:100%;aspect-ratio:1;height:auto}
	section.stack {max-width:46rem;margin:auto}
	.plan-actions {padding-bottom:.45rem}
	@media(max-width:520px){
		.plan-actions .btn {flex:1;font-size:.95rem;padding:.6rem}
		.plan-actions .spacer {display:none}
		.runner .row button {width:100%}
	}

	@media(max-width:960px){
		.runner {gap:.65rem;grid-template-columns:minmax(0,1fr)}
		.runner :is(h2,p,blockquote) {margin:0;overflow-wrap:anywhere}
		.runner h2.now {font:800 1.2rem/1.25 var(--font)}
		.ringwrap:not(.small) {width:clamp(135px,24dvh,218px)}
		.ringwrap :global(svg) {max-width:100%;height:auto}
		.ringwrap .clock {font-size:clamp(1.65rem,4.8dvh,2.5rem)}
		.runner .row {width:100%;gap:.6rem}
		.runner .row button {min-height:46px;padding:.5rem}
		.runner .q {font-size:1rem}
		.runner .q footer {display:none}
		.runner .q:has(button) footer {display:block}
	}
	@media(max-height:720px) and (max-width:960px){
		.runner {gap:.5rem;padding:.65rem}
		.runner .row {display:grid;grid-template-columns:1.2fr 1fr}
		.runner .row button {font-size:.94rem}
		.runner .row + p.muted.small {display:none}
	}
 

	@media(max-width:560px) and (max-height:760px){
		.stack {gap:.6rem}
		.stack p {margin:0;font-size:.92rem}
		.stack h2,.stack h3 {margin:0 0 .35rem}
		.stack .opt {min-height:4.4rem;padding:.55rem;align-content:center}
		.stack .chips {gap:.35rem}
		.stack .chips .chip {padding:.25rem .4rem;font-size:.82rem}
		.stack details summary {margin:0}
	}
	@media(max-width:560px) and (max-height:665px){
		.stack .opt .muted {display:none}
		.stack .opt {min-height:3.5rem}
		.stack {gap:.4rem}
		.stack h3 {font-size:.96rem}
		.stack .plan-actions .btn {font-size:.875rem;padding:.4rem}
	}
</style>
