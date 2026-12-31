<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { onMount } from 'svelte';
	import { hasDuplicateTask, looksLikeTasks } from '#lib/content/tasks.ts';
	import type { Cadence } from '#lib/content/tasks.ts';
	const en=$derived(i18n.locale==='en');
	let title=$state('');
	let note=$state('');
	let minutes=$state<number | undefined>();
	let every=$state<number | undefined>(1);
	let repeat=$state(false);
	let unit=$state<Cadence['unit']>('week');
	let selected=$state<string[]>([]);
	let duplicate=$state(false);
	let deleting=$state(false);
	let list: HTMLUListElement;

	// On a short viewport (including a virtual keyboard) main scrolls instead
	// of the list. Preserve the list's position across that layout change.
	onMount(() => {
		const compact = matchMedia('(max-width:960px) and (max-height:499px)');
		let offset = 0;
		let frame = 0;
		const remember = () => {
			if (!compact.matches) offset = list.scrollTop;
		};
		const revealFocus = () => {
			// Rotation may leave focus on a different task than the saved offset.
			const active = document.activeElement;
			const pane = compact.matches ? list.closest('main') : list;
			if (pane && active instanceof HTMLElement && list.contains(active) && active.matches('.title,.remove')) {
				const task = active.getBoundingClientRect();
				const bounds = pane.getBoundingClientRect();
				if (task.bottom <= bounds.top || task.top >= bounds.bottom) {
					active.scrollIntoView({ block: 'nearest', behavior: 'instant' });
				}
			}
		};
		const restore = () => {
			if (!compact.matches) list.scrollTop = offset;
			// App updates --tot-h on the next frame. Measuring earlier can mistake
			// a temporarily collapsed list for a task that needs scrolling.
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(revealFocus);
		};
		list.addEventListener('scroll', remember);
		compact.addEventListener('change', restore);
		return () => {
			cancelAnimationFrame(frame);
			list.removeEventListener('scroll', remember);
			compact.removeEventListener('change', restore);
		};
	});
	function edit(it:typeof app.items[number]){
		title=it.title;
		note=it.note ?? '';
		minutes=it.durationMin;
		every=it.routine?.every ?? 1;
		repeat=!!it.routine;
		unit=it.routine?.unit ?? 'week';
		selected=[...it.tags];
		deleting=false;
		duplicate=false;
		open=it.id;
	}
	function updateItem(e:SubmitEvent){
		e.preventDefault();
		const it=app.items.find(i=>i.id===open);
		if(!it || !title.trim()) return;
		duplicate=hasDuplicateTask(app.items, [title], it.id);
		if(duplicate) {
			const name = (e.currentTarget as HTMLFormElement).querySelector('textarea[required]');
			if (name instanceof HTMLTextAreaElement) {
				name.focus({ preventScroll: true });
				name.scrollIntoView({ block: 'center', behavior: 'instant' });
			}
			return;
		}
		if (e.submitter instanceof HTMLButtonElement && e.submitter.name === 'activate') it.active = true;
		it.title=title.trim();
		it.note=note.trim() || undefined;
		it.durationMin=minutes;
		it.routine=repeat && every ? { every, unit } : undefined;
		it.tags=[...selected];
		save();
		open=null;
	}
	function cadence(r:Cadence) {
		return en ? 'Every '+r.every+' '+r.unit+(r.every===1?'':'s') : 'Tiap '+r.every+' '+({day:'hari',week:'minggu',month:'bulan'})[r.unit];
	}
	function routePaste(event:ClipboardEvent){
		const text=event.clipboardData?.getData('text/plain');
		if(!text || (!looksLikeTasks(text) && !text.trimStart().startsWith('{') && !/[\r\n]/.test(text.trim()))) return;
		event.preventDefault();
		(event.currentTarget as HTMLInputElement).blur();
		openImport(text);
	}

	import Spark from './Spark.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { flip } from 'svelte/animate';
	
	import { TAGS, tagLabel } from '#lib/content/tags.ts';
	import { ai, app, save, uid, type Stage } from '#lib/state/app.svelte.ts';
	import { XP, gain } from '#lib/state/game.ts';
	import { aiReady, grill, splitItem, type GrillQuestion } from '#lib/ai/byok.ts';
	let { go, openImport }: { openImport:(text?:string)=>void; go: (s: Stage) => void } = $props();

	let draft = $state('');
	let rejected = $state(false);

	

	let open = $state<string | null>(null);
	let busy = $state<string | null>(null);
	let aiError = $state('');
	let grillFor = $state<{ id: string; qs: GrillQuestion[]; i: number } | null>(null);
	let splitFor = $state<{ id: string; parts: string[] } | null>(null);

	const active = $derived(app.items.filter((i) => i.active));
	const MAX = 60;

	const EXAMPLE = [
		['Selesaikan proposal klien', ['kerja', 'uang', 'mendesak']],
		['Olahraga 3x seminggu', ['kesehatan', 'penting']],
		['Belajar Rust 30 menit', ['belajar', 'berat']],
		['Rapikan keuangan bulanan', ['uang', 'penting']],
		['Telepon orang tua', ['keluarga', 'cepat']],
		['Bales email yang menumpuk', ['kerja', 'cepat', 'menunggu']]
	] as const;

	function add(title: string, tags: string[] = []) {
		const t = title.replace(/\s+/g, ' ').trim().slice(0, 120);
		if (!t || app.items.length >= MAX) return;
		if (hasDuplicateTask(app.items, [t])) return;
		app.items.push({ id: uid(), title: t, tags: [...tags], active: true });
		gain(XP.addItem);
		save();
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if(looksLikeTasks(draft) || draft.trimStart().startsWith('{')){openImport(draft);draft='';return}
		const before = app.items.length;
		add(draft);
		rejected = before === app.items.length;
		if (!rejected) {draft = ''; if(active.length>=2 && document.activeElement instanceof HTMLElement)document.activeElement.blur()}
	}

	function remove(id: string) {
		if (app.run?.itemId === id) return;
		app.items = app.items.filter((i) => i.id !== id);
		app.decisions = app.decisions.filter((d) => d.a !== id && d.b !== id);
		if (!app.decisions.length) {
			app.rankingRewarded = false;
			app.rewardedAnswers = 0;
			app.checkpointsDone = 0;
			app.extra = 0;
			app.askedValues = [];
		}
		save();
	}

	async function doSplit(id: string) {
		const it = app.items.find((i) => i.id === id);
		if (!it) return;
		busy = id;
		aiError = '';
		try {
			splitFor = { id, parts: await splitItem(ai, it.title) };
		} catch (e) {
			aiError = e instanceof Error ? e.message : String(e);
		} finally {
			busy = null;
		}
	}

	function acceptSplit() {
		if (!splitFor) return;
		const parts = splitFor.parts.map(p => p.replace(/\s+/g, ' ').trim().slice(0, 120));
		if (parts.length < 2 || parts.some(p => !p) || hasDuplicateTask(app.items, parts, splitFor.id)) {
			aiError = en ? 'Give each task a unique name.' : 'Gunakan nama yang berbeda untuk setiap tugas.';
			return;
		}
		if (app.items.length + parts.length > MAX) {
			aiError = i18n.locale === 'id' ? 'Hasil pemecahan melebihi batas 60 tugas.' : 'This split exceeds the 60-task limit.';
			return;
		}
		const it = app.items.find((i) => i.id === splitFor!.id);
		if (it) {
			it.active = false;
			for (const p of parts) add(p, it.tags);
		}
		splitFor = null;
		open=null;
		save();
	}

	async function doGrill(id: string) {
		const it = app.items.find((i) => i.id === id);
		if (!it) return;
		busy = id;
		aiError = '';
		try {
			const qs = await grill(ai, it.title, it.tags);
			grillFor = qs.length ? { id, qs, i: 0 } : null;
			if (!qs.length) aiError = t('AI tidak memberi pertanyaan yang bisa dipakai.');
		} catch (e) {
			aiError = e instanceof Error ? e.message : String(e);
		} finally {
			busy = null;
		}
	}

	function answerGrill(tag?: string) {
		if (!grillFor) return;
		if (tag) {
			if(!selected.includes(tag)) selected=[...selected,tag];
			const it = app.items.find((i) => i.id === grillFor!.id);
			if (it && !it.tags.includes(tag)) it.tags = [...it.tags, tag];
		}
		gain(3);
		grillFor.i += 1;
		if (grillFor.i >= grillFor.qs.length) grillFor = null;
		save();
	}
</script>

<section class="stack tasks">
	<div class="mission card">
		{#key active.length >= 2}<Spark size={68} celebrate={active.length >= 2}/>{/key}
		<div aria-live="polite">
			<h2>{i18n.locale === 'id' ? ['Tulis dua tugas','Satu lagi!','Siap memilih!'][Math.min(2,active.length)] : ['List two tasks','One more!','Ready to choose!'][Math.min(2,active.length)]}</h2>
			<p class="muted">{active.length < 2 ? (i18n.locale === 'id' ? 'Apa yang ingin kamu kerjakan hari ini?' : 'What do you want to work on today?') : (i18n.locale === 'id' ? 'Ketuk tugas untuk mengatur durasi, rutinitas, atau tag.' : 'Tap a task for duration, repeat schedule or tags.')}</p>
			<div class="slots" aria-hidden="true"><span class:filled={active.length > 0}></span><span class:filled={active.length > 1}></span></div>
		</div>
	</div>
	<form class="row add" onsubmit={submit}>
		<input
			type="text" enterkeyhint="done" onpaste={routePaste}
			bind:value={draft}
			oninput={() => rejected = false}
			placeholder={i18n.locale === 'id' ? 'Mis. Kirim laporan' : 'E.g. Send report'}
			aria-label={t('Item baru')}
			maxlength="120"
		/>
		<button class="btn primary" disabled={!draft.trim()}>{t('Tambah')}</button>
	</form>
	{#if rejected}<p class="err" role="alert">{i18n.locale === 'id' ? 'Tugas sudah ada atau daftar penuh.' : 'Task already listed or list full.'}</p>{/if}
	<div class="row imports">
		<button class="btn small" onclick={() => openImport()}>{en?'Import or copy prompt':'Impor atau salin prompt'}</button>
		{#if app.items.length === 0}
			<button class="btn small" onclick={() => EXAMPLE.forEach(([title, tags]) => add(t(title), [...tags]))}>{t('Pakai contoh')}</button>
		{/if}
		<span class="spacer"></span>
		<span class="muted small" class:empty={!app.items.length}>{t('{n} aktif · maks {m}', { n: active.length, m: MAX })}</span>
	</div>
	{#if !app.items.length}
		<div class="budget">
			<h3>{en?'How much time can you set aside to sort your tasks?':'Bisa sisihkan berapa menit untuk mengurutkan tugas?'}</h3>
			<p class="muted small">{en?'Just for deciding what comes first. You can change this later.':'Ini waktu untuk menentukan mana yang dikerjakan dulu. Durasi kerja diatur nanti.'}</p>
			<div class="chips">
				{#each [1,3,5,10,15] as minutes (minutes)}
					<button class="chip" aria-pressed={minutes*60===app.budgetS} onclick={()=>{app.budgetS=minutes*60;save()}}>{minutes} {en?'min':'mnt'}</button>
				{/each}
			</div>
		</div>
	{/if}
	

	{#if aiError}<p class="err" role="alert">AI: {aiError}</p>{/if}

	{#if active.length >= 2}
		<div class="dock"><button class="btn primary" onclick={() => go('waktu')}>{t('Lanjut')} →</button></div>
	{/if}
	{#if !app.items.length}<p class="empty-guide">{en?'Hold empty space, then swipe to navigate.':'Tahan area kosong, lalu geser untuk membuka menu.'}</p>{/if}
	<ul class="list" bind:this={list} aria-label={en?'Tasks':'Daftar tugas'}>
		{#each app.items as it (it.id)}
			<li class="item" class:off={!it.active} animate:flip={{ duration: 220 }}>
				<div class="head">
					<button
						class="title"
						aria-expanded={open === it.id}
						onclick={() => edit(it)} aria-haspopup="dialog"
					>
						{it.title}
						{#if !it.active}<span class="muted small">{t('(ditunda/dipecah)')}</span>{/if}
					</button>
					<button type="button" class="btn ghost small remove" aria-label={(en?'Details for ':'Detail ')+it.title}
						aria-haspopup="dialog" onclick={()=>edit(it)}>•••</button>
					{#if it.routine || it.durationMin}
						<div class="hint small">{[it.durationMin ? it.durationMin+' min' : '', it.routine ? cadence(it.routine):''].filter(Boolean).join(' · ')}</div>
					{/if}
					{#if it.tags.length}
						<div class="tags small">
							{#each it.tags as tag}<span>{tagLabel(tag)}</span>{/each}
						</div>
					{/if}
					{#if app.run?.itemId === it.id}
						<span class="hint small">{i18n.locale === 'id' ? 'Sedang dipakai di sesi fokus' : 'In use in the focus session'}</span>
					{/if}
				</div>
				{#if open === it.id}
					<Sheet title={en?'Task details':'Detail tugas'} close={()=>open=null}>
						{#snippet actions()}
							<button class="btn primary" type="submit" form="task-edit" disabled={!title.trim()}>{en?'Save changes':'Simpan perubahan'}</button>
							{#if !it.active}
								<button class="btn ghost small" type="submit" form="task-edit" name="activate">{t('Aktifkan')}</button>
							{/if}
						{/snippet}
						<form id="task-edit" class="stack task-edit" onsubmit={updateItem}>
							<label class="field">{en?'Task name':'Nama tugas'}
								<textarea rows="2" maxlength="120" required bind:value={title} aria-invalid={duplicate} aria-describedby={duplicate ? 'task-duplicate' : undefined}
									oninput={(event)=>{event.currentTarget.value=event.currentTarget.value.replace(/[\r\n]+/g,' ');duplicate=false}}
									onkeydown={(e)=>{if(e.key==='Enter' && !e.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}></textarea>
							</label>
							{#if duplicate}<p id="task-duplicate" class="err" role="alert">{en?'Already listed':'Nama tugas sudah ada'}</p>{/if}
							<label class="field">{en?'Estimated minutes (optional)':'Perkiraan durasi (menit, opsional)'}
								<input type="number" inputmode="numeric" min="1" max="1440" step="1" placeholder="25" bind:value={minutes}/>
							</label>
							<label class="toggle"><input type="checkbox" bind:checked={repeat}/>{en?'Recurring task':'Tugas rutin'}</label>
							{#if repeat}
								<div class="interval">
									<label class="field">{en?'Every':'Setiap'}<input type="number" inputmode="numeric" required min="1" max="365" step="1" bind:value={every}/></label>
									<label class="field">{en?'Unit':'Satuan'}
										<select bind:value={unit}>
											<option value="day">{en?'Days':'Hari'}</option>
											<option value="week">{en?'Weeks':'Minggu'}</option>
											<option value="month">{en?'Months':'Bulan'}</option>
										</select>
									</label>
								</div>
								<p class="muted small">{en?'This interval stays on the task. Calendar reminders are not connected yet.':'Jeda ini dicatat di tugas. Pengingat kalender belum terhubung.'}</p>
							{/if}
							<label class="field">{en?'Notes':'Catatan'}<textarea maxlength="400" bind:value={note} placeholder={en?'First step, deadline or dependency':'Langkah pertama, tenggat, atau orang yang ditunggu'}></textarea></label>
							<details>
								<summary>{en?'Task tags':'Tag tugas'} ({selected.length})</summary>
								<div class="chips">
									{#each TAGS as tg (tg.key)}
										<button type="button" class="chip" aria-pressed={selected.includes(tg.key)} title={t(tg.hint)}
											onclick={()=>selected=selected.includes(tg.key)?selected.filter(x=>x!==tg.key):[...selected,tg.key]}>
											{tg.icon} {t(tg.label)}
										</button>
									{/each}
								</div>
							</details>
						</form>
						<div class="tools">
					{#if it.active}
						{#if aiReady(ai)}
							<button class="btn ghost small" disabled={busy === it.id} onclick={() => doGrill(it.id)}
								>{t('Tanya aku')}</button
							>
							<button class="btn ghost small" disabled={busy === it.id || app.run?.itemId === it.id} onclick={() => doSplit(it.id)}>{t('Pecah')}</button>
						{/if}
					{/if}
					</div>
						{#if aiError}<p role="alert">{aiError}</p>{/if}
						{#if app.run?.itemId!==it.id}
							{#if deleting}
								<div class="row">
									<p>{en?'Delete this task and its comparisons?':'Hapus tugas beserta jawaban yang terkait?'}</p>
									<button class="btn" onclick={()=>deleting=false}>{t('Batal')}</button>
									<button class="btn danger" onclick={()=>{open=null;remove(it.id)}}>{en?'Delete':'Hapus'}</button>
								</div>
							{:else}
								<button class="btn ghost danger" onclick={()=>deleting=true}>{en?'Delete task':'Hapus tugas'}</button>
							{/if}
						{/if}
				{#if grillFor?.id === it.id}
					{@const g = grillFor.qs[grillFor.i]}
					<div class="grill">
						<p><b>{g.q}</b></p>
						<div class="row">
							<button class="btn small" onclick={() => answerGrill(g.a.tag)}>{g.a.label}</button>
							<span class="muted small">{t('atau')}</span>
							<button class="btn small" onclick={() => answerGrill(g.b.tag)}>{g.b.label}</button>
							<button class="btn ghost small" onclick={() => (grillFor = null)}>{t('Cukup')}</button>
						</div>
					</div>
				{/if}
				{#if splitFor?.id === it.id}
					<div class="grill">
						<p><b>{t('Pecah jadi:')}</b></p>
						<ul>
							{#each splitFor.parts as p, k (k)}<li>{p}</li>{/each}
						</ul>
						<div class="row">
							<button class="btn primary small" onclick={acceptSplit}>{t('Pakai ini')}</button>
							<button class="btn ghost small" onclick={() => (splitFor = null)}>{t('Tidak')}</button>
						</div>
					</div>
				{/if}
					</Sheet>
				{/if}
			</li>
		{/each}
	</ul>

</section>

<style>
	.add input {
		flex: 1;
		min-width: 12rem;
	}
	.list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.5rem;
	}
	.item {
		background: var(--card);
		border: var(--bw2) solid var(--line);
		border-radius: var(--radius);
		padding: 0.4rem 0.6rem;
		display: grid;
		gap: 0.5rem;
	}
	.item.off {
		opacity: 0.55;
	}

	.head {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 44px;
		align-items: start;
		column-gap: .5rem;
	}
	.title {
		text-align: left;
		background: none;
		border: 0;
		font-weight: 600;
		font-size: 1.05rem;
		min-height: var(--touch);
		min-width: 0;
		padding: .45rem .25rem;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.title[aria-expanded='true'] {color:var(--primary-2)}
	.remove {width:44px;height:44px;padding:0}
	.tags, .hint, .tools {grid-column:1/-1;min-width:0}
	.tags, .tools {display:flex;flex-wrap:wrap;gap:.3rem .55rem}
	.tools:empty {display:none}
	.tags {color:var(--muted-fg);padding:0 .25rem .35rem}
	.tags span {max-width:100%;line-height:1.45}
	.grill {
		background: var(--primary-soft);
		border-radius: 0.7rem;
		padding: 0.75rem;
	}
	.err {
		color: var(--bad);
	}

	section {max-width:42rem;margin:auto}
	.mission {display:flex;align-items:center;gap:1rem;background:#fff9e6}
	.mission p {margin:0}
	.slots {display:flex;gap:.3rem;margin-top:.55rem}
	.slots span {height:8px;width:3rem;background:#e4dcf2;border-radius:6px}
	.slots .filled {background:#168c67}
	.dock {padding-bottom:.15rem}
	.list, .item {grid-template-columns:minmax(0,1fr)}
	.dock button {width:100%}
	.add input {min-width:0}
	@media(max-width:420px){.mission {padding:.8rem;gap:.65rem}.row {gap:.5rem}.add .btn {padding-inline:.75rem}}


	.toggle {display:flex;align-items:center;gap:.7rem;font-weight:600;min-height:44px}
	.toggle input {width:22px;height:22px;accent-color:var(--primary)}
	.interval {display:grid;grid-template-columns:1fr 1.6fr;gap:.8rem}
	.interval label {min-width:0}
	.danger {color:var(--bad);margin:.6rem auto 0}
	.task-edit {gap:.85rem}
	.task-edit textarea {field-sizing:content;min-height:calc(4lh + 1.1rem + 4px);max-height:clamp(7rem,calc(var(--tot-h,100dvh) - 12rem),16rem);line-height:1.4;overscroll-behavior:none}
	.task-edit textarea[required] {min-height:calc(2lh + 1.1rem + 4px)}
	.tasks .list:has(:global(dialog[open])) {overflow:hidden}
	.hint {padding:0 .25rem .35rem;color:var(--primary-2)}
	.task-edit summary {display:flex;min-height:44px;align-items:center;justify-content:space-between}
	.task-edit summary::after {content:'+'}
	.task-edit details[open] summary::after {content:'−'}
	@media(max-width:960px) {
		.tasks {gap:.7rem;display:flex;flex-direction:column;height:100%;min-height:0}
		.tasks > :not(.list){flex:none}
		.tasks .list {flex:1;min-height:0;overflow-y:auto;overscroll-behavior:none;align-content:start;padding:2px 2px .75rem}
		.item {border:1.5px solid #d0c4e0;border-radius:16px;gap:0;padding:.3rem .65rem;background:var(--card);box-shadow:0 2px 0 #33245012}
		.item:has(.title:focus-visible) {outline:2px solid var(--primary);outline-offset:-2px}
		.title {font-size:1rem}
		.dock {order:4}
		.imports {gap:.3rem}
		.imports button {box-shadow:none;border:0;color:var(--primary-2);background:transparent;padding:0 .15rem;text-align:left}
		.imports .small {font-size:.875rem}
		.imports .spacer {display:none}
		.imports > :last-child {margin-left:auto}
		.mission {background:transparent;padding:0;border:none;box-shadow:none}
		.mission p {font-size:.93rem}
		.mission h2 {margin:0 0 .25rem}
		.slots {display:none}
		.add input {border-width:2px}
	}
	@media(max-width:960px) and (max-height:499px) {
		.tasks {height:auto;min-height:100%}
		.tasks .list {overflow:visible;flex:auto}
		.mission p,.mission :global(svg) {display:none}
		.dock {order:0}
	}


	.budget {padding:1rem;background:var(--card);border-radius:18px;border:1px solid #e2d8ec}
	.budget h3 {font:600 1.1rem/1.3 var(--font)}
	.budget .chip {padding:.3rem .6rem;min-width:44px}
	.tasks:has(.add input:focus) .budget {display:none}


	@media(max-width:960px){
		.imports .empty {display:none}
		.imports {gap:.5rem;justify-content:space-between}
		.imports button {border:1px solid #d5c9e1;border-radius:.85rem;padding:0 .55rem;justify-content:center;background:#fffaf9}
		.imports button:first-child {flex:1 0 auto}
		.imports .small {font-size:.86rem}
		.budget {padding:.95rem}
		.budget .chips {display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.35rem}
		.budget .chip {font-size:.85rem;padding:.2rem .1rem;min-width:0;line-height:1.15}
		.budget h3 {margin-bottom:.5rem}
		.budget p {margin:0 0 1rem}
		.imports .muted {text-align:right}
	}
	@media(max-width:360px) {
		.imports .small {font-size:.81rem}
		.imports button {padding-inline:.4rem}
		.budget {padding:.75rem}
	}
 
@media(max-height:665px) and (max-width:960px) {
		.mission p {display:none}
		.mission :global(svg) {width:36px;height:36px}
		.tasks {gap:.55rem}
		.imports {flex-wrap:wrap}
		.budget {padding:.7rem}
		.budget p {font-size:.85rem;margin-bottom:.65rem}
	}
	.empty-guide {display:none}
	@media(max-width:960px) and (min-height:710px){
		.empty-guide {display:block;font-size:.84rem;color:var(--muted-fg);text-align:center;margin:0;pointer-events:none}
	}
</style>
