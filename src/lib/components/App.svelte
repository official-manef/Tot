<script lang="ts">
	import { i18n, setLocale, t } from '#lib/i18n/i18n.svelte.ts';
	import { onMount } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { app, dayLog, save, type Stage } from '#lib/state/app.svelte.ts';
	import { initEngine, rt } from '#lib/state/runtime.svelte.ts';
	import { level, onToast, addWater } from '#lib/state/game.ts';
	import { cloud } from '#lib/state/cloud.svelte.ts';
	import Welcome from './Welcome.svelte';
	import Onboarding from './Onboarding.svelte';
	import Items from './Items.svelte';
	import TimeBudget from './TimeBudget.svelte';
	import Duel from './Duel.svelte';
	import Results from './Results.svelte';
	import Focus from './Focus.svelte';
	import Settings from './Settings.svelte';

	let toasts = $state<{ id: number; msg: string }[]>([]);
	let settingsOpen = $state(false);
	let n = 0;

	type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
	let installEvent = $state<InstallEvent | null>(null);

	onMount(() => {
		void initEngine();
		// Home-screen shortcuts open /app?stage=…
		const wanted = new URL(location.href).searchParams.get('stage');
		if (wanted === 'duel' && app.items.filter((x) => x.active).length >= 2) go('duel');
		else if (wanted === 'fokus' && app.decisions.length) go('fokus');
		const onPrompt = (e: Event) => {
			e.preventDefault();
			installEvent = e as InstallEvent;
		};
		window.addEventListener('beforeinstallprompt', onPrompt);
		window.addEventListener('appinstalled', () => (installEvent = null));
		onToast((msg) => {
			const id = ++n;
			toasts.push({ id, msg });
			setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 2600);
		});
	});

	const lv = $derived(level(app.xp));
	const water = $derived(app.days[new Date().toLocaleDateString('sv-SE')]?.water ?? 0);

	const steps: { stage: Stage; label: string }[] = [
		{ stage: 'kenal', label: 'Kenali' },
		{ stage: 'daftar', label: 'Daftar' },
		{ stage: 'waktu', label: 'Waktu' },
		{ stage: 'duel', label: 'Pilih' },
		{ stage: 'hasil', label: 'Hasil' },
		{ stage: 'fokus', label: 'Fokus' }
	];
	const stepIndex = $derived(steps.findIndex((s) => s.stage === app.stage));

	function go(stage: Stage) {
		app.stage = stage;
		save();
		if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	async function install() {
		if (!installEvent) return;
		await installEvent.prompt();
		await installEvent.userChoice;
		installEvent = null;
	}

	function water1() {
		dayLog();
		addWater();
	}
</script>

<header class="top">
	<button class="brand" onclick={() => go('mulai')} aria-label={t('Ke awal')}>
		<img class="gem" src="/favicon.svg" alt="" width="22" height="22" /> <span class="name">{t('Pilih Prioritas')}</span>
	</button>
	<div class="spacer"></div>
	<button class="water" onclick={water1} title={t('Tambah satu gelas air')}>
		💧 <span>{water}/8</span><span class="sr-only"> {t('gelas air hari ini, tekan untuk menambah')}</span>
	</button>
	<div class="xp" title="{app.xp} XP">
		<span class="lv">Lv {lv.level}</span>
		<span class="bar"><span style="width:{(lv.into / lv.need) * 100}%"></span></span>
	</div>
	{#if installEvent}
		<button class="btn small" onclick={install}>{t('Pasang')}</button>
	{/if}
	<button
		class="lang"
		onclick={() => setLocale(i18n.locale === 'id' ? 'en' : 'id')}
		aria-label={t('Bahasa')}
		title={t('Bahasa')}>{i18n.locale === 'id' ? 'EN' : 'ID'}</button
	>
	{#if cloud.enabled && !cloud.signedIn}
		<a class="btn small" href="/auth/login" data-sveltekit-reload>{t('Masuk')}</a>
	{:else if cloud.signedIn}
		<span class="sync" title={cloud.sync === 'error' ? cloud.syncError : t('Sinkron akun')}
			>{cloud.sync === 'error' ? '⚠️' : cloud.sync === 'syncing' ? '⟳' : '☁️'}<span class="sr-only"
				>Status sinkron: {cloud.sync}</span
			></span
		>
	{/if}
	<button class="btn ghost small" onclick={() => (settingsOpen = true)} aria-label={t('Pengaturan')}>⚙️</button>
</header>

{#if app.stage !== 'mulai'}
	<nav class="steps" aria-label={t('Langkah')}>
		{#each steps as s, i (s.stage)}
			<button
				class="step"
				class:on={i === stepIndex}
				class:done={i < stepIndex}
				aria-current={i === stepIndex ? 'step' : undefined}
				onclick={() => go(s.stage)}
				disabled={(s.stage === 'duel' || s.stage === 'waktu') && app.items.filter((x) => x.active).length < 2}
			>
				<span class="dot">{i < stepIndex ? '✓' : i + 1}</span><span class="lbl">{t(s.label)}</span>
			</button>
		{/each}
	</nav>
{/if}

<main>
	{#if rt.error}
		<div class="card" role="alert">
			{t('Mesin hitung gagal dimuat ({e}). Muat ulang halaman. Datamu tetap tersimpan di perangkat ini.', { e: rt.error })}
		</div>
	{:else}
		{#key app.stage}
			<div in:fly={{ y: 12, duration: 220 }}>
				{#if app.stage === 'mulai'}
					<Welcome {go} />
				{:else if app.stage === 'kenal'}
					<Onboarding {go} />
				{:else if app.stage === 'daftar'}
					<Items {go} />
				{:else if app.stage === 'waktu'}
					<TimeBudget {go} />
				{:else if app.stage === 'duel'}
					<Duel {go} />
				{:else if app.stage === 'hasil'}
					<Results {go} />
				{:else if app.stage === 'fokus'}
					<Focus {go} />
				{/if}
			</div>
		{/key}
	{/if}
</main>

{#if settingsOpen}
	<Settings close={() => (settingsOpen = false)} />
{/if}

<div class="toasts" aria-live="polite">
	{#each toasts as t (t.id)}
		<div class="toast" in:fly={{ y: 20 }} out:fade>{t.msg}</div>
	{/each}
</div>

<style>
	.top {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.6rem 1rem;
		background: color-mix(in srgb, var(--card) 90%, transparent);
		backdrop-filter: blur(8px);
		border-bottom: var(--bw) solid var(--line);
	}
	.brand {
		border: 0;
		background: none;
		font-weight: 800;
		font-size: 1.05rem;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-height: var(--touch);
	}
	.gem {
		image-rendering: pixelated;
	}
	.water {
		border: var(--bw2) solid var(--line);
		background: var(--card);
		border-radius: 999px;
		min-height: 2.25rem;
		padding: 0 0.7rem;
		font-size: 0.9rem;
	}
	.xp {
		font-family: var(--font-px);
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.8rem;
		font-weight: 700;
	}
	.bar {
		width: 4.5rem;
		height: 0.75rem;
		border-radius: 999px;
		border: var(--bw2) solid var(--line);
		background: var(--surface);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--hi);
		transition: width 500ms ease;
	}
	.steps {
		display: flex;
		gap: 0.25rem;
		justify-content: center;
		padding: 0.75rem 0.5rem 0;
		overflow-x: auto;
	}
	.step {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		border: 0;
		background: none;
		padding: 0.3rem 0.5rem;
		border-radius: 999px;
		color: var(--muted-fg);
		font-size: 0.85rem;
		min-height: 2.25rem;
	}
	.step:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.step .dot {
		font-family: var(--font-px);
		display: grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 50%;
		background: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	.step.on {
		color: var(--fg);
		font-weight: 700;
	}
	.step.on .dot {
		background: var(--primary);
		color: var(--primary-fg);
	}
	.step.done .dot {
		background: var(--good);
		color: white;
	}
	@media (max-width: 560px) {
		.step .lbl {
			display: none;
		}
		.step.on .lbl {
			display: inline;
		}
		.bar {
			width: 3rem;
		}
		.name {
			display: none;
		}
	}
	.sync {
		font-size: 1rem;
	}
	.lang {
		border: var(--bw2) solid var(--line);
		background: var(--card);
		border-radius: 999px;
		min-height: 2.25rem;
		padding: 0 0.6rem;
		font-size: 0.8rem;
		font-weight: 700;
	}
	.brand,
	.xp,
	.water {
		white-space: nowrap;
	}
	main {
		max-width: 64rem;
		margin: 0 auto;
		padding: 1.25rem 1rem 5rem;
	}
	.toasts {
		position: fixed;
		top: 4.25rem;
		pointer-events: none;
		left: 50%;
		transform: translateX(-50%);
		display: grid;
		gap: 0.5rem;
		z-index: 50;
	}
	.toast {
		background: var(--bg);
		color: var(--hi);
		font-family: var(--font-px);
		border: var(--bw) solid var(--line);
		padding: 0.6rem 1rem;
		border-radius: 999px;
		font-weight: 600;
		box-shadow: var(--shadow);
	}
</style>
