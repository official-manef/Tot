<script lang="ts">
	import { looksLikeTasks } from '#lib/content/tasks.ts';
	import Sheet from './Sheet.svelte';
	import DeviceStatus from './DeviceStatus.svelte';
	import PwaSettings from './PwaSettings.svelte';
	import { i18n, t } from '#lib/i18n/i18n.svelte.ts';
	import { PROVIDERS, aiReady, coach } from '#lib/ai/byok.ts';
	import { ai, app, resetAll, restoreSnapshot } from '#lib/state/app.svelte.ts';
	import { cloud, recheckSession, refreshStatus, removeKey, saveKey, signOut, unsyncedLocalRisk } from '#lib/state/cloud.svelte.ts';
	import { QUOTE_COUNT } from '#lib/content/quotes.ts';
	let { close, openImport }: { openImport:(text?:string)=>void; close: () => void } = $props();

	
	let test = $state('');
	let busy = $state(false);
	let backup = $state('');
	let msg = $state('');
	let confirmReset = $state(false);
	let logoutFailed = $state(false);
	let loggingOut = $state(false);
	let forgetLocal = $state(false);
	let provider = $state('openai');
	const localRisk = $derived(unsyncedLocalRisk());
	let model = $state('');
	let key = $state('');
	let keyMsg = $state('');

	$effect(() => {
		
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

	async function exportAll() {
		if (cloud.signedIn) {
			const status = await recheckSession({ force: true });
			if (status !== 'ok') {
				msg = t('Sesi tidak bisa diverifikasi. Ekspor dibatalkan.');
				return;
			}
		}
		backup = JSON.stringify($state.snapshot(app), null, 2);
		msg = t('Salin teks di bawah untuk cadangan.');
	}

	async function downloadBackup() {
		if (cloud.signedIn) {
			const status = await recheckSession({ force: true });
			if (status !== 'ok') {
				msg = t('Sesi tidak bisa diverifikasi. Ekspor dibatalkan.');
				return;
			}
		}
		const url = URL.createObjectURL(new Blob([JSON.stringify($state.snapshot(app),null,2)],{type:'application/json'}));
		const link = document.createElement('a');
		link.href = url;
		link.download = 'TOT-' + new Date().toISOString().slice(0,10) + '.json';
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url),60000);
	}

	async function leave() {
		if (loggingOut) return;
		loggingOut = true;
		try {
			logoutFailed = !(await signOut({ forgetLocal: forgetLocal && !unsyncedLocalRisk() }));
		} finally {
			loggingOut = false;
		}
	}

	function importAll() {
		if(looksLikeTasks(backup) && !/"decisions"\s*:/.test(backup)){openImport(backup);return}
		try {
			const j = JSON.parse(backup);
			if (j.version !== 2) throw new Error(t('Format bukan cadangan Pilih Prioritas v2'));
			const restored = restoreSnapshot(j);
			msg = restored
				? t('Cadangan dipulihkan.')
				: t('Pemulihan dibatalkan karena tab lain baru saja mengatur ulang data atau penyimpanan gagal.');
		} catch (e) {
			msg = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<Sheet title={t('Pengaturan')} {close}>
	<div class="stack">
		<DeviceStatus />
		<PwaSettings dirty={Boolean(busy || key || model || backup)} />
		<section class="stack">
			<h3>{t('Akun')}</h3>
			{#if !cloud.enabled && !cloud.signedIn}
				<p class="muted small">{t('Login belum diaktifkan di server ini. Semua data tetap tersimpan di perangkat ini.')}</p>
				<p class="muted small">{t('Data tamu tetap di perangkat ini sebagai teks biasa. Masuk tidak mengunggahnya otomatis. Profil browser yang sama bisa melihat data tamu dan data akun mana pun yang belum dihapus.')}</p>
			{:else if cloud.signedIn}
				<div class="row">
					<span>{t('Masuk sebagai')} <b>{cloud.email ?? t('akun Google')}</b></span>
					<span class="spacer"></span>
					<button class="btn small" disabled={loggingOut} onclick={leave}>{t('Keluar')}</button>
				</div>
				{#if logoutFailed}
					<p role="alert">{i18n.locale === 'id' ? 'Gagal keluar. Periksa koneksi, lalu coba lagi.' : 'Sign-out failed. Check your connection and try again.'}</p>
				{/if}
				<p class="muted small">{t('Salinan lokal akun ini disimpan sebagai teks biasa di browser ini, terpisah dari data tamu dan akun lain. Keluar tidak menghapusnya kecuali kamu mencentang kotak di bawah. Siapa pun yang memakai profil browser yang sama bisa membacanya. Hanya cookie sesi dan kunci BYOK di server yang dienkripsi; cadangan lokal tidak dienkripsi.')}</p>
				<label class="row forget">
					<input type="checkbox" bind:checked={forgetLocal} disabled={localRisk} />
					<span>{t("Hapus data akun ini dari perangkat setelah keluar")}</span>
				</label>
				<p class="muted small">{t('Hanya data akun yang sedang masuk. Data tamu dan akun lain tetap ada.')}</p>
				{#if localRisk}
					<p class="muted small" role="status">{t('Sinkron belum selesai. Data akun tetap di perangkat ini.')}</p>
				{:else if !cloud.enabled}
					<p class="muted small" role="status">{t('Sinkron nonaktif — menghapus salinan lokal menghapus satu-satunya salinan di perangkat ini.')}</p>
				{/if}
				<p class="muted small">{i18n.locale === 'id'
					? 'Data tamu dan data lama tersimpan terpisah. Untuk memindahkannya, keluar, ekspor cadangan, lalu masuk dan pulihkan. Pemulihan mengganti data akun.'
					: 'Guest and older device data stay separate. To move them, sign out, export a backup, then sign in and restore it. Restoring replaces account data.'}</p>
				<p class="muted small" role="status">
					{t('Sinkron:')} {!cloud.enabled
						? (i18n.locale === 'id' ? 'nonaktif' : 'disabled')
						: cloud.sync === 'ok'
						? t('tersimpan di akunmu')
						: cloud.sync === 'syncing'
							? t('menyinkron…')
							: cloud.sync === 'error'
								? `${t('gagal')} (${cloud.syncError})`
								: t('belum')}
				</p>
			{:else}
				<p class="muted small">{t('Data tamu tetap di perangkat ini sebagai teks biasa. Masuk tidak mengunggahnya otomatis. Profil browser yang sama bisa melihat data tamu dan data akun mana pun yang belum dihapus.')}</p>
				<p class="muted small">{i18n.locale === 'id' ? 'Masuk untuk membuka data akun dan memakai AI. Data tamu tidak diunggah otomatis.' : 'Sign in to access your account data and AI. Guest data stays on this device.'}</p>
				<a class="btn primary small" href="/auth/login" data-sveltekit-reload>{t('Masuk dengan Google')}</a>
			{/if}
		</section>

		{#if cloud.signedIn && cloud.client}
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
			<button class="btn small" onclick={downloadBackup}>{i18n.locale === 'id'?'Unduh cadangan JSON':'Download JSON backup'}</button>
			<textarea bind:value={backup} aria-label={t('Cadangan JSON')} placeholder={t('Tempel cadangan di sini untuk memulihkan')}
			></textarea>
			{#if msg}<p class="small" role="status">{msg}</p>{/if}
			{#if confirmReset}
				<div class="row">
					<span class="small">{t('Hapus semua item, jawaban, XP, dan profil?')}</span>
					<button class="btn small danger" onclick={() => (resetAll(), (confirmReset = false), close())}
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
</Sheet>

<style>
	.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
	.forget {
		align-items: flex-start;
		font-weight: 600;
	}
	.forget input {
		margin-top: 0.35rem;
		width: 1.15rem;
		height: 1.15rem;
		accent-color: var(--primary);
	}
</style>
