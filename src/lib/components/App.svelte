<script lang="ts">
	import Sheet from './Sheet.svelte';
	import PwaNotice from './PwaNotice.svelte';
	import { MediaQuery } from 'svelte/reactivity';
	const phone = new MediaQuery('(max-width: 960px)');
	let drawer = $state<'steps'|'tools'|'progress'|null>(null);
	let pane:HTMLElement;
	let offline = $state(false);
	const id = $derived(i18n.locale === 'id');
	const labels = $derived(id ? ['Gaya kerja','Daftar tugas','Atur waktu','Bandingkan','Prioritas','Fokus'] : ['Work style','Tasks','Planning time','Compare','Priorities','Focus']);
	let gesture:{x:number;y:number;at:number}|null=null;
	let suppressUntil=0;
	import { holdMenu } from '#lib/hold-menu.ts';
	import Bulk from './Bulk.svelte';
	import type { TaskDraft } from '#lib/content/tasks.ts';
	import { gain, XP } from '#lib/state/game.ts';
	let holding=$state(false);
	let incoming=$state<string|null>(null);
	function openImport(value=''){
		drawer=null;
		settingsOpen=false;
		if(app.stage!=='daftar') go('daftar');
		incoming=value;
	}
	function accept(rows:TaskDraft[]){
		const items=rows.map(r=>({id:uid(),active:true,title:r.title,tags:[...r.tags],durationMin:r.durationMin,routine:r.routine,note:r.note}));
		app.items.push(...items);
		gain(XP.addItem*items.length);
		const key=++n;
		toasts=[{id:key,msg:id?items.length+' tugas ditambahkan':items.length+' tasks added'}];
		setTimeout(()=>toasts=toasts.filter(t=>t.id!==key),1900);
		requestAnimationFrame(()=>pane?.querySelector('.item:last-child')?.scrollIntoView({block:'nearest'}));
	}
	function openDirection(x:number,y:number){
		if (!document.querySelector('dialog[open]'))
			drawer=Math.abs(x)>Math.abs(y)?(x<0?'tools':'progress'):(y<0?'steps':'progress');
	}
	onMount(()=>holdMenu(pane,openDirection,active=>holding=active,()=>phone.current));
	function beginDrag(e:PointerEvent){
		if(!e.isPrimary) return;
		gesture={x:e.clientX,y:e.clientY,at:performance.now()};
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function endDrag(e:PointerEvent){
		if(!gesture) return;
		const x=e.clientX-gesture.x,y=e.clientY-gesture.y,elapsed=performance.now()-gesture.at;
		gesture=null;
		if(Math.max(Math.abs(x),Math.abs(y))<22) return;
		suppressUntil=performance.now()+400;
		if(elapsed<120) return;
		openDirection(x,y);
	}
	onMount(()=>{
		// The cached guest shell may have been built in a different language.
		// A failed request can hit the offline shell while navigator.onLine is true.
		const saved = document.cookie.match(/(?:^|; *)pp_lang=(id|en)(?:;|$)/)?.[1];
		if (saved === 'id' || saved === 'en') i18n.locale = saved;
		else if (!navigator.onLine) i18n.locale = navigator.language.startsWith('id') ? 'id' : 'en';
		document.documentElement.lang = i18n.locale;
		const viewport=window.visualViewport;
		const root=document.documentElement;
		let frame=0;
		function update(){
			offline=!navigator.onLine;
			cancelAnimationFrame(frame);
			frame=requestAnimationFrame(()=>{
				if(viewport && viewport.scale!==1) return;
				// Elastic scrolling can report offsets outside the layout viewport.
				const h=Math.min(innerHeight,viewport?.height ?? innerHeight);
				const y=Math.max(0,Math.min(viewport?.offsetTop ?? 0,innerHeight-h));
				const resized=root.style.getPropertyValue('--tot-h')!==h+'px';
				root.style.setProperty('--tot-h',h+'px');
				root.style.setProperty('--tot-y',y+'px');
				root.style.setProperty('--tot-bottom',Math.max(0,innerHeight-h-y)+'px');
				const current=document.activeElement;
				if(resized && current instanceof HTMLElement && current.matches('textarea,input,select') && (h<innerHeight || current.closest('dialog[open]'))){
					const bounds=current.getBoundingClientRect();
					if(bounds.bottom>y+h-12 || bounds.top<y+52) current.scrollIntoView({block:'center',behavior:'instant'});
				}
			});
		}
		update();
		viewport?.addEventListener('resize',update);
		viewport?.addEventListener('scroll',update);
		window.addEventListener('resize',update);
		window.addEventListener('online',update);
		window.addEventListener('offline',update);
		return ()=>{
			cancelAnimationFrame(frame);
			viewport?.removeEventListener('resize',update);
			viewport?.removeEventListener('scroll',update);
			window.removeEventListener('resize',update);
			window.removeEventListener('online',update);
			window.removeEventListener('offline',update);
			for(const key of ['--tot-h','--tot-y','--tot-bottom'])root.style.removeProperty(key);
		};
	});

	import { i18n, setLocale, t } from '#lib/i18n/i18n.svelte.ts';
	import { onMount } from 'svelte';
	import { fade, fly } from 'svelte/transition';
	import { app, dayLog, persistSnapshot, save, uid, type Stage } from '#lib/state/app.svelte.ts';
	import { initEngine, rt } from '#lib/state/runtime.svelte.ts';
	import { level, onToast, addWater } from '#lib/state/game.ts';
	import { cloud, recheckSession } from '#lib/state/cloud.svelte.ts';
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
	let reward = $state('');
	let rewardKey = $state(0);
	let rewardTimeout: ReturnType<typeof setTimeout>;
	const activeCount = $derived(app.items.filter(x => x.active).length);
	function showReward(event: Event) {
		const { amount, promoted } = (event as CustomEvent<{amount:number; promoted:boolean}>).detail;
		rewardKey++;
		reward = promoted ? 'Lv ' + lv.level + ' ★ +' + amount + ' XP' : '+' + amount + ' XP';
		clearTimeout(rewardTimeout);
		rewardTimeout = setTimeout(() => reward = '', 1450);
	}

	import { platform } from '#lib/pwa/platform.ts';
	const device = platform(navigator.userAgent, navigator.maxTouchPoints);
	const display = matchMedia('(display-mode: standalone)');
	const launched = () => display.matches || (navigator as Navigator & {standalone?:boolean}).standalone === true;
	let installedMode = $state(launched());
	let installBusy = $state(false);
	type InstallEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };
	let installEvent = $state<InstallEvent | null>(null);

	onMount(() => {
		void initEngine();
		window.addEventListener('tot:xp', showReward);
		// Home-screen shortcuts open /app?stage=…
		const query = new URL(location.href).searchParams;
		if (app.stage === 'mulai' && !app.items.length && (query.get('start') === 'list' || query.get('source') === 'pwa')) app.stage = 'daftar';
		const wanted = query.get('stage');
		// Opening a shortcut must not mark a fresh account snapshot as newer
		// than the remote data that is still being fetched.
		if (wanted === 'daftar') app.stage = 'daftar';
		else if (wanted === 'duel') app.stage = activeCount >= 2 ? 'duel' : 'daftar';
		else if (wanted === 'fokus') app.stage = app.run || app.decisions.length ? 'fokus' : 'daftar';
		if (wanted) {
			if (!cloud.signedIn || app.updatedAt !== undefined) persistSnapshot();
			const url = new URL(location.href);
			url.searchParams.delete('stage');
			history.replaceState(history.state, '', url);
		}
		const onPrompt = (e: Event) => {
			e.preventDefault();
			installEvent = e as InstallEvent;
		};
		window.addEventListener('beforeinstallprompt', onPrompt);
		const installed = () => { installEvent = null; installedMode = true; };
		const modeChanged = () => { installedMode = launched(); };
		display.addEventListener('change',modeChanged);
		window.addEventListener('appinstalled', installed);
		onToast((msg) => {
			const id = ++n;
			toasts = [{ id, msg }];
			setTimeout(() => (toasts = toasts.filter((t) => t.id !== id)), 1550);
		});
		return () => {
			window.removeEventListener('beforeinstallprompt', onPrompt);
			window.removeEventListener('appinstalled', installed);
			display.removeEventListener('change',modeChanged);
			window.removeEventListener('tot:xp', showReward);
			clearTimeout(rewardTimeout);
			onToast(null);
		};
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
		if (app.stage === 'hasil' || app.stage === 'daftar') toasts = [];
		drawer=null;
		pane?.scrollTo(0,0);
		app.stage = stage;
		save();
		if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'instant' });
	}

	async function install() {
		const event = installEvent;
		if (!event || installBusy || installedMode) return;
		installBusy = true;
		installEvent = null;
		try {
			await event.prompt();
			await event.userChoice;
		} catch {
			// The prompt is single-use. Leave browser instructions available.
		} finally {
			installBusy = false;
		}
	}

	function completed(stage:Stage){
		switch(stage){
			case 'kenal': return app.onboardingIndex >= 9;
			case 'daftar': return activeCount>=2;
			case 'waktu': case 'duel': return app.decisions.length>0;
			default: return false;
		}
	}

	function water1() {
		dayLog();
		addWater();
	}

	let maskEl: HTMLDialogElement | undefined = $state();
	const masked = $derived(cloud.signedIn && cloud.masked);
	$effect(() => {
		if (!masked) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
			}
		};
		window.addEventListener('keydown', onKey, true);
		queueMicrotask(() => {
			try {
				if (maskEl && !maskEl.open) maskEl.showModal();
			} catch {
				// Avoid WPT inert-with-modal-dialog-003 blocking Retry if top-layer stacking throws:
				// close underlying sheet modals without unmounting their Svelte state/drafts, and show the mask open.
				for (const sheet of document.querySelectorAll<HTMLDialogElement>('dialog.sheet[open]')) sheet.close();
				if (maskEl && !maskEl.open) maskEl.show();
			}
			maskEl?.querySelector('button')?.focus();
		});
		return () => window.removeEventListener('keydown', onKey, true);
	});
</script>

<div class="shell" inert={masked} aria-hidden={masked ? 'true' : undefined}>
<header class="top">
	{#if phone.current}
		<div class="caption"><img src="/favicon.svg" alt="" width="22" height="22"/>{labels[stepIndex] ?? t('Pilih Prioritas')}</div>
		{#if offline}<span class="small">Offline</span>{/if}
	{:else}
		<button class="brand" onclick={() => go('mulai')} aria-label={t('Ke awal')}>
			<img class="gem" src="/favicon.svg" alt="" width="22" height="22" /> <span class="name">{t('Pilih Prioritas')}</span>
		</button>
		<div class="spacer"></div>
		{@render controls()}
	{/if}
	<div class="xp" title="{app.xp} XP">
		<span class="lv">Lv {lv.level}</span>
		<span class="points">{app.xp} XP</span>
		{#key rewardKey}{#if reward}<span class="reward" role="status">{reward}</span>{/if}{/key}
		<span class="bar"><span style="width:{(lv.into / lv.need) * 100}%"></span></span>
	</div>
	
</header>
{#snippet controls()}
	<button class="water" onclick={water1} title={t('Tambah satu gelas air')}>
		<svg aria-hidden="true" width="13" height="16" viewBox="0 0 13 16" shape-rendering="crispEdges"><path fill="#184d91" d="M5 0h3v3h2v3h2v2h1v5h-2v2H9v1H4v-1H2v-2H0V8h1V6h2V3h2z"/><path fill="#5bd4ff" d="M6 3h1v2h2v3h2v5H9v1H4v-1H2V8h2V5h2z"/><path fill="white" d="M3 9h2v3H3z"/></svg>{#if phone.current}{id?'Tambah air':'Log water'}{/if} <span>{water}/8</span><span class="sr-only"> {t('gelas air hari ini, tekan untuk menambah')}</span>
	</button>
	{#if installEvent && !installedMode}
		<button class="btn small" onclick={install}>{t('Pasang')}</button>
	{/if}
	<button
		class="lang"
		onclick={() => setLocale(i18n.locale === 'id' ? 'en' : 'id')}
		aria-label={t('Bahasa')}
		title={t('Bahasa')}>{phone.current ? (id ? 'English' : 'Bahasa Indonesia') : (id?'EN':'ID')}</button
	>
	{#if cloud.enabled && !cloud.signedIn}
		<a class="btn small" href="/auth/login" data-sveltekit-reload>{t('Masuk')}</a>
	{:else if cloud.enabled && cloud.signedIn}
		<span class="sync" title={cloud.sync === 'error' ? cloud.syncError : t('Sinkron akun')}
			>{cloud.sync === 'error' ? '⚠️' : cloud.sync === 'syncing' ? '⟳' : '☁️'}<span class="sr-only"
				>Status sinkron: {cloud.sync}</span
			></span
		>
	{/if}
	<button class="btn ghost small settings" onclick={() => {drawer=null;settingsOpen=true}} aria-label={t('Pengaturan')}><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 2h6l1 3 3 1 2-1 2 5-3 2 1 3 2 1-3 5-3-1-2 1-1 2H9l-1-3-3-1-2 1-2-5 3-2v-3L1 9l3-5 3 1 2-1z"/><circle cx="12" cy="12" r="3.5"/></svg>{#if phone.current}{t('Pengaturan')}{/if}</button>

{/snippet}
{#snippet navigation()}
	<nav class="steps" aria-label={t('Langkah')}>
		{#each steps as s, i (s.stage)}
			<button
				class="step"
				class:on={i === stepIndex}
				class:done={completed(s.stage)}
				aria-current={i === stepIndex ? 'step' : undefined}
				onclick={() => go(s.stage)}
				aria-label={labels[i]}
				disabled={(['duel','waktu'].includes(s.stage) && activeCount < 2) ||
					(['hasil','fokus'].includes(s.stage) && !app.run && (!activeCount || !app.decisions.length))}
			>
				<span class="dot">{completed(s.stage) ? '✓' : i + 1}</span><span class="lbl">{labels[i]}</span>
			</button>
		{/each}
	</nav>
{/snippet}
{#if !phone.current && app.stage !== 'mulai'}{@render navigation()}{/if}
<main bind:this={pane}>
	{#if rt.error}
		<div class="card" role="alert">
			{t('Mesin hitung gagal dimuat ({e}). Muat ulang halaman. Datamu tetap tersimpan di perangkat ini.', { e: rt.error })}
		</div>
	{:else}
		{#key app.stage}
			<div class="stage">
				{#if app.stage === 'mulai'}
					<Welcome {go} />
				{:else if app.stage === 'kenal'}
					<Onboarding {go} />
				{:else if app.stage === 'daftar'}
					<Items {go} {openImport} />
				{:else if app.stage === 'waktu'}
					<TimeBudget {go} />
				{:else if app.stage === 'duel'}
					<Duel {go} />
				{:else if app.stage === 'hasil'}
					<Results {go} {openImport} />
				{:else if app.stage === 'fokus'}
					<Focus {go} />
				{/if}
			</div>
		{/key}
	{/if}
</main>
<PwaNotice />
{#if holding}
	<div class="gesture-guide" role="status">
		<span>↑ Menu</span><span>← {id?'Lainnya':'More'} · {id?'Progres':'Progress'} →</span><span>↓ {id?'Progres':'Progress'}</span>
	</div>
{/if}
{#if phone.current}
	<nav class="rail" aria-label={id?'Menu bawah':'Bottom menu'}>
		<button onclick={()=>drawer='progress'}>
			<svg viewBox="0 0 24 24"><path d="M4 19v-6m8 6V5m8 14V9"/></svg>
			{id?'Progres':'Progress'}
		</button>
		<button class="handle" aria-haspopup="dialog" onpointerdown={beginDrag} onpointerup={endDrag}
			onpointercancel={()=>gesture=null} onclick={(e)=>{if(!e.detail || performance.now()>suppressUntil)drawer='steps'}}>
			<span></span> Menu
		</button>
		<button onclick={()=>drawer='tools'}>
			<svg viewBox="0 0 24 24"><path d="M3 7h5m5 0h8M3 17h10m5 0h3"/><circle cx="10" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>
			{id?'Lainnya':'More'}
		</button>
	</nav>
	{#if drawer}
		<Sheet title={drawer==='steps'?'Menu':drawer==='tools'?(id?'Lainnya':'More'):(id?'Progres hari ini':'Today')} close={()=>drawer=null}>
			{#if drawer==='steps'}
				{@render navigation()}
				<p class="hint">{id?'Tahan area kosong selama sepertiga detik atau tahan tombol Menu. Geser ↑ untuk pindah halaman, ← untuk alat, atau → dan ↓ untuk progres. Tarik pegangan panel ke bawah untuk menutup.':'Hold blank space for a third of a second or hold Menu. Drag up for pages, left for tools, or right or down for progress. Drag the sheet handle down to close.'}</p>
			{:else if drawer==='tools'}
				<div class="controlGrid">{@render controls()}
					<button class="btn" onclick={()=>go('mulai')}>{t('Ke awal')}</button>
				</div>
				{#if !installedMode && !installBusy && !installEvent && device !== 'other'}
					<p class="hint">{device === 'ios'
						? (id?'Safari → Bagikan → Tambahkan ke Layar Utama. Aktifkan Buka sebagai App Web jika tersedia, lalu ketuk Tambah.':'Safari → Share → Add to Home Screen. Enable Open as Web App if available, then tap Add.')
						: (id?'Chrome → ⋮ → Tambahkan ke layar utama → Instal, jika tersedia.':'Chrome → ⋮ → Add to Home screen → Install, if available.')}</p>
				{/if}
			{:else}
				{@const today=app.days[new Date().toLocaleDateString('sv-SE')]}
				<div class="stack">
					<h3>Lv {lv.level} · {app.xp} XP</h3>
					<progress value={lv.into} max={lv.need}></progress>
					<span>{lv.need-lv.into} XP {id?'ke level berikutnya':'to next level'}</span>
					<b>{today?.minutes ?? 0} {id?'menit fokus':'focus minutes'} · {water} {id?'gelas air':'glasses of water'}</b>
					<button class="btn" onclick={water1}>{t('Tambah satu gelas air')}</button>
					{#if app.run}<button class="btn primary" onclick={()=>go('fokus')}>{id?'Kembali ke sesi':'Resume session'}</button>{/if}
				</div>
			{/if}
		</Sheet>
	{/if}
{/if}
</div>

<div class="overlays" inert={masked} aria-hidden={masked ? 'true' : undefined}>
	{#if incoming!==null}
		<Bulk initial={incoming} close={()=>incoming=null} add={accept}/>
	{/if}
	{#if settingsOpen}
		<Settings {openImport} close={() => (settingsOpen = false)} />
	{/if}
</div>

<div class="toasts" aria-live="polite">
	{#each toasts as t (t.id)}
		<div class="toast" in:fly={{ y: 20 }} out:fade>{t.msg}</div>
	{/each}
</div>

{#if masked}
	<dialog
		class="session-mask"
		role="alertdialog"
		aria-modal="true"
		aria-labelledby="session-mask-title"
		bind:this={maskEl}
		oncancel={(e) => e.preventDefault()}
	>
		<div class="card">
			<h2 id="session-mask-title">{id ? 'Sesi tidak bisa diverifikasi' : 'Session could not be verified'}</h2>
			<p>{id
				? 'Draf di layar ini tetap ada. Coba lagi untuk memeriksa sesi tanpa menutup editor.'
				: 'Drafts on this screen are preserved. Retry to recheck the session without closing the editor.'}</p>
			<button class="btn primary" disabled={cloud.recheck === 'checking'} onclick={() => void recheckSession({ force: true })}>{cloud.recheck === 'checking' ? (id ? 'Memeriksa…' : 'Checking…') : (id ? 'Coba lagi' : 'Retry')}</button>
		</div>
	</dialog>
{/if}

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
		display:flex;align-items:center;gap:.2rem;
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

	.top {justify-content:center;padding:.4rem max(1rem, calc((100vw - 64rem)/2));flex-wrap:wrap;gap:.45rem}
	.xp {position:relative;display:grid;grid-template-columns:auto auto;gap:0 .55rem}
	.points {color:var(--primary-2)}
	.bar {grid-column:1/-1;width:100%}
	.reward {position:absolute;top:0;right:0;left:auto;transform:none;background:var(--hi);padding:.2rem .6rem;border:2px solid;border-radius:12px;box-shadow:var(--shadow-sm);pointer-events:none}
	.steps {gap:.35rem;padding-top:1rem}
	.step {min-height:44px}
	.step.on {background:var(--card);box-shadow:var(--shadow-sm);outline:2px solid var(--line)}
	.step.done .dot {background:#167350}
	.top button,.top a {min-height:44px;min-width:44px}
	.toasts {top:auto;bottom:calc(1rem + env(safe-area-inset-bottom));width:max-content;max-width:90vw;text-align:center}
	.toast {font-family:var(--font);font-size:.95rem}
	@media(prefers-reduced-motion:no-preference){
		.reward {animation:pop .3s ease-out}
		.stage {animation:arrive .18s ease-out}
	}
	@keyframes pop {from{transform:translateY(6px) scale(.7)} 60%{transform:translateY(0) scale(1.14)}}
	@keyframes arrive {from{opacity:.4;transform:translateY(6px)}}
	@media(max-width:650px){
		.top {padding:.3rem .45rem;gap:.2rem}
		.name {display:none}
		.water,.lang,.top .btn {padding:.1rem .35rem}
		main {padding:.95rem .85rem 5rem}
		.steps {gap:0;padding:.55rem .25rem .2rem}
		.step {flex-direction:column;gap:.18rem;flex:1;padding:.23rem 0;font-size:.72rem;max-width:4.6rem;border-radius:12px}
		.step .lbl {display:inline}
		.step:disabled {opacity:.67}
	}
	@media(max-width:370px){.points {display:none}.xp {display:flex;flex-direction:column}.bar {width:2.6rem}}


	.top .settings {padding:0;color:var(--fg)}
	.top a {text-decoration:none}
	@media(max-width:560px) {
		.top {background:var(--card)}
		.step:disabled {opacity:1;color:#635871}
		.step:disabled .dot {background:#e6dfed;color:#61546d}
		.step .lbl {font-size:.75rem}
	}


	.shell {height:100dvh;display:flex;flex-direction:column;min-height:0;overflow:hidden}
	main {flex:1;min-height:0;width:100%;overflow-y:auto;overscroll-behavior:none;scroll-padding:1rem}
	.top,.steps,.rail {flex:none}
	.caption {display:flex;align-items:center;gap:.6rem;font-weight:800;font-size:1.07rem;min-width:0;margin-right:auto}
	.hint {margin:1.1rem 0 0;color:var(--muted-fg);font-size:.92rem}
	.controlGrid {display:grid;grid-template-columns:1fr 1fr;gap:.8rem}
	.controlGrid :is(button,a) {min-height:48px;justify-content:center;border:1px solid #cbbfdf;background:white;border-radius:14px;text-decoration:none;font-weight:600;font-size:1rem;box-shadow:none}
	.controlGrid .settings {gap:.4rem}
	progress {width:100%;accent-color:var(--primary)}
	.rail {display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:.5rem;background:var(--card);border-top:1px solid #d4cae1;padding:6px max(12px,env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
	.rail button {display:grid;place-items:center;align-content:center;gap:2px;background:none;border:0;min-height:50px;font-size:.8rem;font-weight:600}
	.rail svg {width:22px;height:22px;stroke:currentColor;stroke-width:2.25;stroke-linecap:round;fill:none}
	.rail .handle {background:var(--primary-soft);color:var(--primary-2);border-radius:17px;font-size:1rem;touch-action:none;user-select:none;-webkit-touch-callout:none}
	.handle span {height:4px;width:32px;background:currentColor;border-radius:5px}
	@media(max-width:960px){
		.shell {position:fixed;inset:var(--tot-y,0px) 0 auto;height:var(--tot-h,100dvh)}
		.top {position:static;min-height:52px;gap:.8rem;padding:calc(8px + env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) 8px max(16px,env(safe-area-inset-left));background:var(--card);border-bottom:1px solid #d7cde4}
		.xp {display:grid;gap:1px 8px}.bar{width:100%}.points {display:inline}
		main {padding:1rem max(16px,env(safe-area-inset-right)) 1rem max(16px,env(safe-area-inset-left))}
		.steps {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.7rem;padding:4px;overflow:visible}
		.steps .step {display:flex;flex-direction:row;gap:.6rem;min-height:62px;border-radius:15px;background:#f4effa;max-width:none;padding:.65rem;text-align:left;color:var(--fg)}
		.steps .step.on {outline:2px solid var(--primary);background:var(--primary-soft);box-shadow:none}
		.steps .step .lbl {display:inline;font-size:.95rem;line-height:1.2}
		.steps .step .dot {flex:none}
		.steps .step:disabled {opacity:.65}
		.toasts {bottom:calc(74px + env(safe-area-inset-bottom))}
		.shell:has(:global(input:focus)):not(:has(:global(dialog[open]))) .rail {display:none}
	}
	@media(max-height:465px) and (max-width:960px){
		.top {min-height:40px;padding-block:calc(3px + env(safe-area-inset-top)) 3px}
		.rail button {min-height:44px}
		.rail {padding-block:2px calc(2px + env(safe-area-inset-bottom))}
	}


	@media(max-width:960px){
		.stage {height:100%;min-height:0}
		.stage > :global(section:not(.tasks)) {padding-bottom:1rem}
	}

@media(max-width:960px){
		.top .caption {line-height:1.16}
		.rail button {color:var(--fg)}
		.controlGrid :is(button,a) {min-width:0;overflow-wrap:anywhere;padding:.55rem .35rem;white-space:normal}
		.controlGrid .settings {display:flex;align-items:center}
		.toasts {top:auto}
	}
@media(max-width:960px) and (max-height:660px){
		main {padding-block:.5rem}
		.rail {padding-block:3px calc(3px + env(safe-area-inset-bottom))}
		.rail button {min-height:44px}
	}
	.gesture-guide {
		pointer-events:none;position:fixed;top:33%;left:50%;transform:translate(-50%,-50%);
		z-index:55;display:grid;gap:.5rem;text-align:center;
		padding:.8rem 1.25rem;border-radius:20px;box-shadow:0 6px 22px #1b11353d;
		background:var(--line);color:#fff;white-space:nowrap;font-weight:600
	}
	.gesture-guide span:first-child {color:var(--hi)}
	.overlays {
		display: contents;
	}
	.session-mask {
		position: fixed;
		inset: 0;
		z-index: 90;
		width: 100%;
		max-width: none;
		height: 100%;
		max-height: none;
		margin: 0;
		padding: 1.25rem;
		border: 0;
		background: var(--bg);
		display: grid;
		place-items: center;
	}
	.session-mask::backdrop {
		background: var(--bg);
	}
	.session-mask .card {
		width: min(28rem, 100%);
		background: var(--card);
		border: var(--bw) solid var(--line);
		box-shadow: var(--shadow);
	}
 
</style>
