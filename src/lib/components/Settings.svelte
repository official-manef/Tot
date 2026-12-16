<script lang="ts">
	import { t } from '#lib/i18n/i18n.svelte.ts';
	import { PROVIDERS, aiReady, coach } from '#lib/ai/byok.ts';
	import { ai, app, fresh, resetAll, save } from '#lib/state/app.svelte.ts';
	import { cloud, refreshStatus, removeKey, saveKey, signOut } from '#lib/state/cloud.svelte.ts';
	import { QUOTE_COUNT } from '#lib/content/quotes.ts';
	let { close }: { close: () => void } = $props();

	let dialog: HTMLDialogElement;
	let test = $state('');
	let busy = $state(false);
	let backup = $state('');
	let msg = $state('');
	let confirmReset = $state(false);
	let provider = $state('openai');
	let model = $state('');
	let key = $state('');
	let keyMsg = $state('');

	$effect(() => {
		dialog.showModal();
		void refreshStatus();
	});

	const hint = $derived(PROVIDERS.find((p) => p.key === provider));
	const s = $derived(cloud.status);

	async function tryAi() {
		busy = true;
		test = '';
		try {
			test = await coach(ai, 'seimbang', ['mencoba koneksi'], 'mengetes koneksi AI');
		} catch (e) {
			test = `${t('Gagal')}: ${e instanceof Error ? e.message : e}`;
		} finally {
			busy = false;
		}
	}

	async function storeKey() {
		busy = true;
		keyMsg = '';
		try {
			await saveKey(provider, model, key);
			keyMsg = t('Kunci tersimpan terenkripsi. Kunci tidak bisa dibaca lagi dari aplikasi.');
			ai.mode = 'byok';
		} catch (e) {
			keyMsg = e instanceof Error ? e.message : String(e);
		} finally {
			key = '';
			busy = false;
		}
	}

	function exportAll() {
		backup = JSON.stringify($state.snapshot(app), null, 2);
		msg = t('Salin teks di bawah untuk cadangan.');
	}

	function importAll() {
		try {
			const j = JSON.parse(backup);
			if (j.version !== 2) throw new Error(t('Format bukan cadangan Pilih Prioritas v2'));
			Object.assign(app, { ...fresh(), ...j });
			save();
			msg = t('Cadangan dipulihkan.');
		} catch (e) {
			msg = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<dialog bind:this={dialog} onclose={close} aria-labelledby="set-title">
	<div class="stack">
		<div class="row">
			<h2 id="set-title">{t('Pengaturan')}</h2>
			<span class="spacer"></span>
			<button class="btn ghost small" onclick={() => dialog.close()} aria-label={t('Tutup')}>✕</button>
		</div>

		<section class="stack">
			<h3>{t('Akun')}</h3>
			{#if !cloud.enabled}
				<p class="muted small">{t('Login belum diaktifkan di server ini. Semua data tetap tersimpan di perangkat ini.')}</p>
			{:else if cloud.signedIn}
				<div class="row">
					<span>{t('Masuk sebagai')} <b>{cloud.email ?? t('akun Google')}</b></span>
					<span class="spacer"></span>
					<button class="btn small" onclick={signOut}>{t('Keluar')}</button>
				</div>
				<p class="muted small" role="status">
					{t('Sinkron:')} {cloud.sync === 'ok'
						? t('tersimpan di akunmu')
						: cloud.sync === 'syncing'
							? t('menyinkron…')
							: cloud.sync === 'error'
								? `${t('gagal')} (${cloud.syncError})`
								: t('belum')}
				</p>
			{:else}
				<p class="muted small">{t('Masuk untuk menyinkron data antar perangkat dan memakai AI.')}</p>
				<a class="btn primary small" href="/auth/login" data-sveltekit-reload>{t('Masuk dengan Google')}</a>
			{/if}
		</section>

		{#if cloud.signedIn}
			<section class="stack">
				<h3>{t('AI')}</h3>
				<div class="chips" role="radiogroup" aria-label={t('Sumber AI')}>
					<button class="chip" role="radio" aria-checked={ai.mode === 'default'} onclick={() => (ai.mode = 'default')}
						>{t('AI bawaan')}</button
					>
					<button class="chip" role="radio" aria-checked={ai.mode === 'byok'} onclick={() => (ai.mode = 'byok')}
						>{t('Kunci sendiri')}</button
					>
				</div>
				{#if s}
					{#if ai.mode === 'default'}
						<p class="muted small">
							{#if s.defaultReady}
								{t('Model {m}. Sisa hari ini: {r} dari {l} permintaan. Batas ini menjaga biaya bersama tetap aman.', { m: s.defaultModel ?? '', r: Math.max(0, s.defaultLimit - s.defaultUsed), l: s.defaultLimit })}
							{:else}
								AI bawaan belum diaktifkan oleh admin.
							{/if}
						</p>
					{:else}
						{#if s.byok}
							<div class="row">
								<span class="small"
									>{t('Tersimpan:')} <b>{s.byok.provider}</b> · {s.byok.model} · kunci ••••{s.byok.last4}</span
								>
								<span class="spacer"></span>
								<button class="btn ghost small" onclick={removeKey}>{t('Hapus kunci')}</button>
							</div>
							<p class="muted small">{t('Pemakaian hari ini {u}/{l}. Biaya mengikuti akun penyedia milikmu.', { u: s.byokUsed, l: s.byokLimit })}</p>
						{/if}
						{#if s.byokReady}
							<p class="muted small">
								{t('Kunci dienkripsi (AES-256-GCM) di server, terikat ke akunmu, dan tidak pernah dikirim balik ke browser.')}
							</p>
							<label class="field"
								>{t('Penyedia')}
								<select bind:value={provider}>
									{#each PROVIDERS as p (p.key)}<option value={p.key}>{p.label}</option>{/each}
								</select>
							</label>
							<label class="field"
								>{t('Model')}
								<input type="text" bind:value={model} placeholder={t(hint?.modelHint ?? '')} autocomplete="off" />
							</label>
							<label class="field"
								>{t('Kunci API')}
								<input type="password" bind:value={key} placeholder={hint?.keyHint} autocomplete="off" />
							</label>
							<div class="row">
								<button class="btn small" disabled={busy || key.length < 8 || !model.trim()} onclick={storeKey}
									>{s.byok ? t('Ganti kunci') : t('Simpan terenkripsi')}</button
								>
							</div>
							{#if keyMsg}<p class="small" role="status">{keyMsg}</p>{/if}
						{:else}
							<p class="muted small">{t('Penyimpanan kunci sendiri belum diaktifkan oleh admin.')}</p>
						{/if}
					{/if}
				{/if}
				<div class="row">
					<button class="btn small" disabled={!aiReady(ai) || busy} onclick={tryAi}>{busy ? t('Mengetes…') : t('Tes AI')}</button>
				</div>
				{#if test}<p class="small" role="status">{test}</p>{/if}
			</section>
		{/if}

		<section class="stack">
			<h3>{t('Data di perangkat ini')}</h3>
			<div class="row">
				<button class="btn small" onclick={exportAll}>{t('Ekspor cadangan')}</button>
				<button class="btn small" onclick={importAll} disabled={!backup.trim()}>{t('Pulihkan dari teks')}</button>
			</div>
			<textarea bind:value={backup} aria-label={t('Cadangan JSON')} placeholder={t('Tempel cadangan di sini untuk memulihkan')}
			></textarea>
			{#if msg}<p class="small" role="status">{msg}</p>{/if}
			{#if confirmReset}
				<div class="row">
					<span class="small">{t('Hapus semua item, jawaban, XP, dan profil?')}</span>
					<button class="btn small danger" onclick={() => (resetAll(), (confirmReset = false), dialog.close())}
						>{t('Ya, hapus')}</button
					>
					<button class="btn small" onclick={() => (confirmReset = false)}>{t('Batal')}</button>
				</div>
			{:else}
				<button class="btn small" onclick={() => (confirmReset = true)}>{t('Mulai dari nol…')}</button>
			{/if}
		</section>

		<p class="muted small">
			{t('Mesin hitung Rust (WASM): Bradley–Terry–Davidson Bayesian, pemilihan pertanyaan berbasis informasi, cek tiap 5 jawaban. {n} kutipan dalam 3 nada.', { n: QUOTE_COUNT })}
		</p>
	</div>
</dialog>

<style>
	dialog {
		width: min(36rem, calc(100vw - 2rem));
		max-height: calc(100vh - 2rem);
		border: var(--bw2) solid var(--line);
		border-radius: var(--radius);
		background: var(--card);
		box-shadow:var(--shadow);
		color: var(--fg);
		padding: 1.25rem;
	}
	dialog::backdrop {
		background: rgb(20 12 40 / 55%);
	}
	.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
</style>
