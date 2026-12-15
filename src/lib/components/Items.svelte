<script lang="ts">
	import { t } from '#lib/i18n/i18n.svelte.ts';
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { TAGS, tagLabel } from '#lib/content/tags.ts';
	import { ai, app, save, uid, type Stage } from '#lib/state/app.svelte.ts';
	import { XP, gain } from '#lib/state/game.ts';
	import { aiReady, grill, splitItem, type GrillQuestion } from '#lib/ai/byok.ts';
	let { go }: { go: (s: Stage) => void } = $props();

	let draft = $state('');
	let bulk = $state('');
	let showBulk = $state(false);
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
		if (app.items.some((i) => i.active && i.title.toLowerCase() === t.toLowerCase())) return;
		app.items.push({ id: uid(), title: t, tags: [...tags], active: true });
		gain(XP.addItem);
		save();
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		add(draft);
		draft = '';
	}

	function addBulk() {
		bulk
			.split(/\r?\n/)
			.map((l) => l.replace(/^[-*\d.)\s]+/, ''))
			.forEach((l) => add(l));
		bulk = '';
		showBulk = false;
	}

	function importList() {
		try {
			const j = JSON.parse(bulk);
			const list = Array.isArray(j) ? j : j.items;
			for (const it of list ?? []) add(String(it.title ?? it), Array.isArray(it.tags) ? it.tags : []);
			bulk = '';
			showBulk = false;
		} catch {
			addBulk();
		}
	}

	function toggleTag(id: string, tag: string) {
		const it = app.items.find((i) => i.id === id);
		if (!it) return;
		it.tags = it.tags.includes(tag) ? it.tags.filter((t) => t !== tag) : [...it.tags, tag];
		save();
	}

	function remove(id: string) {
		app.items = app.items.filter((i) => i.id !== id);
		app.decisions = app.decisions.filter((d) => d.a !== id && d.b !== id);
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
		const it = app.items.find((i) => i.id === splitFor!.id);
		if (it) {
			it.active = false;
			for (const p of splitFor.parts) add(p, it.tags);
		}
		splitFor = null;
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
			const it = app.items.find((i) => i.id === grillFor!.id);
			if (it && !it.tags.includes(tag)) it.tags = [...it.tags, tag];
		}
		gain(3);
		grillFor.i += 1;
		if (grillFor.i >= grillFor.qs.length) grillFor = null;
		save();
	}
</script>

<section class="stack">
	<div>
		<h2>{t('Apa saja yang sedang berebut perhatianmu?')}</h2>
		<p class="muted">
			{t('Tulis singkat, satu per baris. Ketuk item untuk memberi tag (opsional, tapi membuat cek nilai lebih tajam).')}
		</p>
	</div>

	<form class="row add" onsubmit={submit}>
		<input
			type="text"
			bind:value={draft}
			placeholder={t('mis. Selesaikan laporan bulanan')}
			aria-label={t('Item baru')}
			maxlength="120"
		/>
		<button class="btn primary" disabled={!draft.trim()}>{t('Tambah')}</button>
	</form>
	<div class="row">
		<button class="btn small" onclick={() => (showBulk = !showBulk)}>{t('Tempel banyak / impor daftar')}</button>
		{#if app.items.length === 0}
			<button class="btn small" onclick={() => EXAMPLE.forEach(([title, tags]) => add(t(title), [...tags]))}>{t('Pakai contoh')}</button>
		{/if}
		<span class="spacer"></span>
		<span class="muted small">{t('{n} aktif · maks {m}', { n: active.length, m: MAX })}</span>
	</div>
	{#if showBulk}
		<div class="card stack" transition:fly={{ y: -8 }}>
			<label class="field"
				>{t('Satu item per baris, atau JSON daftar dari orang lain')}
				<textarea bind:value={bulk} placeholder={t('Item satu') + '\n' + t('Item dua')}></textarea>
			</label>
			<div class="row"><button class="btn primary small" onclick={importList}>{t('Masukkan')}</button></div>
		</div>
	{/if}

	{#if aiError}<p class="err" role="alert">AI: {aiError}</p>{/if}

	<ul class="list">
		{#each app.items as it (it.id)}
			<li class="item" class:off={!it.active} animate:flip={{ duration: 220 }} in:fly={{ y: 10 }}>
				<div class="head">
					<button
						class="title"
						aria-expanded={open === it.id}
						onclick={() => (open = open === it.id ? null : it.id)}
					>
						{it.title}
						{#if !it.active}<span class="muted small">{t('(ditunda/dipecah)')}</span>{/if}
					</button>
					<div class="tags small">{it.tags.map(tagLabel).join(' · ')}</div>
					{#if it.active}
						{#if aiReady(ai)}
							<button class="btn ghost small" disabled={busy === it.id} onclick={() => doGrill(it.id)}
								>{t('Tanya aku')}</button
							>
							<button class="btn ghost small" disabled={busy === it.id} onclick={() => doSplit(it.id)}>{t('Pecah')}</button>
						{/if}
					{:else}
						<button class="btn ghost small" onclick={() => ((it.active = true), save())}>{t('Aktifkan')}</button>
					{/if}
					<button class="btn ghost small" aria-label={t('Hapus {x}', { x: it.title })} onclick={() => remove(it.id)}>✕</button>
				</div>
				{#if open === it.id}
					<div class="chips" transition:fly={{ y: -6, duration: 150 }}>
						{#each TAGS as tg (tg.key)}
							<button
								class="chip"
								aria-pressed={it.tags.includes(tg.key)}
								title={t(tg.hint)}
								onclick={() => toggleTag(it.id, tg.key)}>{tg.icon} {t(tg.label)}</button
							>
						{/each}
					</div>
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
			</li>
		{/each}
	</ul>

	<div class="row">
		<span class="muted small"
			>{active.length < 2 ? t('Butuh minimal 2 item.') : t('Siap. Berikutnya: tentukan berapa lama kamu mau menjawab.')}</span
		>
		<span class="spacer"></span>
		<button class="btn primary" disabled={active.length < 2} onclick={() => go('waktu')}>{t('Lanjut')}</button>
	</div>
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
		display: flex;
		align-items: center;
		gap: 0.25rem;
		flex-wrap: wrap;
	}
	.title {
		flex: 1;
		text-align: left;
		background: none;
		border: 0;
		font-weight: 600;
		min-height: var(--touch);
		padding: 0 0.25rem;
	}
	.tags {
		color: var(--muted-fg);
	}
	.grill {
		background: var(--primary-soft);
		border-radius: 0.7rem;
		padding: 0.75rem;
	}
	.err {
		color: var(--bad);
	}
</style>
