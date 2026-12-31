<script lang="ts">
	import Spark from './Spark.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { fly } from 'svelte/transition';
	import { QUESTIONS, type Choice } from '#lib/content/onboarding.ts';
	import { app, save, type Stage } from '#lib/state/app.svelte.ts';
	import { gain } from '#lib/state/game.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	const i = $derived(Math.min(app.onboardingIndex, QUESTIONS.length));
	const q = $derived(QUESTIONS[i]);

	function pick(choice: Choice, other: Choice) {
		if (q.kind === 'profile') {
			const patch = choice.apply(app.profile);
			if (patch) Object.assign(app.profile, patch);
		} else if (choice.value && other.value) {
			app.values = app.values.filter(
				(v) => !([v.winner, v.loser].includes(choice.value!) && [v.winner, v.loser].includes(other.value!))
			);
			app.values.push({ winner: choice.value, loser: other.value, confirmed: false });
		}
		gain(2);
		next();
	}

	function next() {
		app.onboardingIndex = i + 1;
		save();
		if (app.onboardingIndex >= QUESTIONS.length) go('daftar');
	}

	function onkey(e: KeyboardEvent) {
		if (!q || e.repeat || e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || document.querySelector('dialog[open]')) return;
		if (e.key === 'ArrowLeft') pick(q.a, q.b);
		else if (e.key === 'ArrowRight') pick(q.b, q.a);
		else if (e.key === 'ArrowDown') next();
		else return;
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={onkey} />

<section class="wrap">
	{#if q}
		<div class="coach"><Spark size={72}/></div>
		<p class="muted small">{t('Kenalan {i} dari {n}', { i: i + 1, n: QUESTIONS.length })} · {q.kind === 'value' ? t('nilai') : t('gaya kerja')}</p>
		<div class="progress"><span style="width:{(i / QUESTIONS.length) * 100}%"></span></div>
		{#key q.id}
			<div in:fly={{ x: 40, duration: 220 }}>
				<h2>{q.id==='tone'?(i18n.locale==='id'?'Kalau kamu menunda tugas, bagaimana kami sebaiknya mengingatkanmu?':'How should we encourage you when you put a task off?'):t(q.prompt)}</h2>
				<p class="muted small">{q.id==='tone'?(i18n.locale==='id'?'Pilihan ini mengatur gaya bahasa saat sesi fokus.':'This sets the tone of your focus messages.'):t(q.why)}</p>
				<div class="pair">
					<button class="opt" onclick={() => pick(q.a, q.b)}>
						<span class="ic">{q.a.icon}</span>{t(q.a.label)}<kbd>←</kbd>
					</button>
					<span class="or">{t('atau')}</span>
					<button class="opt" onclick={() => pick(q.b, q.a)}>
						<span class="ic">{q.b.icon}</span>{t(q.b.label)}<kbd>→</kbd>
					</button>
				</div>
				<div class="row center">
					<button class="btn ghost small" onclick={next}>{t('Lewati')}</button>
					{#if i > 0}
						<button class="btn ghost small" onclick={() => (app.onboardingIndex = i - 1)}>{t('Kembali')}</button>
					{/if}
				</div>
			</div>
		{/key}
	{:else}
		<h2>{t('Kenalan selesai.')}</h2>
		<button class="btn primary" onclick={() => go('daftar')}>{t('Isi daftar')}</button>
	{/if}
</section>

<style>
	.wrap {
		max-width: 40rem;
		margin: 1.5rem auto;
		text-align: center;
	}
	.progress {
		height: 0.4rem;
		background: var(--muted);
		border-radius: 999px;
		overflow: hidden;
		margin-bottom: 1.5rem;
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--primary);
		transition: width 300ms ease;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 0.75rem;
		margin: 1.5rem 0;
	}
	.or {
		color: var(--muted-fg);
		font-weight: 700;
		font-size: 0.85rem;
	}
	.opt {
		display: grid;
		gap: 0.4rem;
		place-items: center;
		min-height: 9rem;
		border-radius: 1.1rem;
		border: var(--bw) solid var(--line);
		background: var(--card);
		font-weight: 700;
		font-size: 1.05rem;
		padding: 1rem;
		box-shadow: var(--shadow);
		background: var(--surface);
		transition:
			transform 140ms ease,
			border-color 140ms ease;
	}
	.opt:hover {
		transform: translateY(-3px);
		border-color: var(--primary);
	}
	.ic {
		font-size: 2.2rem;
	}
	kbd {
		font-size: 0.7rem;
		color: var(--muted-fg);
		font-family: inherit;
	}
	.center {
		justify-content: center;
	}
	@media (max-width: 480px) {
		.pair {
			grid-template-columns: 1fr;
		}
		kbd {
			display: none;
		}
	}

	.coach {display:grid;place-items:center}
	.wrap {margin:.3rem auto}
	.progress {height:.8rem;border:2px solid var(--line)}
	@media(max-width:520px){.pair {grid-template-columns:1fr;gap:.5rem}.opt {width:100%;min-height:6rem}.or,kbd {display:none}}


	@media(max-width:960px) and (max-height:820px){
		.progress {margin-bottom:.9rem}
		.coach :global(svg) {width:46px;height:46px}
		.wrap p {margin-bottom:.55rem}
		.pair {margin:.65rem 0}
		.opt {min-height:4.6rem;grid-template-columns:auto 1fr;padding:.65rem 1rem;gap:.6rem}
		.ic {font-size:1.55rem}
		kbd {display:none}
	}
	@media(max-height:640px) and (max-width:960px){
		.coach {display:none}
		.wrap h2 {font-size:1.21rem}
		.opt {min-height:3.65rem;padding:.35rem 1rem}
	}
</style>
