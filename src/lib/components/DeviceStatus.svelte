<script lang="ts">
	import { onMount } from 'svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';
	import { backendHealth } from '#lib/backend.ts';
	import { cloud, pullOrPush } from '#lib/state/cloud.svelte.ts';
	import { rt, initEngine } from '#lib/state/runtime.svelte.ts';
	import { storage } from '#lib/state/app.svelte.ts';

	const id = $derived(i18n.locale === 'id');
	let api = $state('');
	let checking = $state(false);
	let mode = $state<'unknown'|'normal'|'persistent'|'denied'>('unknown');
	let saving = $state(false);
	let canPersist = $state(false);
	const abort = new AbortController();

	onMount(() => {
		try {
			canPersist = typeof navigator.storage?.persist === 'function';
			void navigator.storage?.persisted?.().then(ok => {
				if (mode === 'unknown') mode = ok ? 'persistent' : 'normal';
			}).catch(() => {});
		} catch { canPersist = false; }
		return () => abort.abort();
	});

	async function protect() {
		saving = true;
		try { mode = await navigator.storage.persist() ? 'persistent' : 'denied'; }
		catch { mode = 'denied'; }
		finally { saving = false; }
	}

	async function probe() {
		checking = true;
		const abortRequest = new AbortController();
		const timeout = setTimeout(() => abortRequest.abort(), 7000);
		const stop = () => abortRequest.abort();
		abort.signal.addEventListener('abort',stop);
		try {
			const res = await fetch('/api/backend/health', {cache:'no-store',signal:abortRequest.signal});
			if (!res.ok) { api = res.status === 503 ? 'off' : 'error'; return; }
			const result = backendHealth.safeParse(await res.json());
			api = result.success ? 'v' + result.data.version : 'error';
		} catch { api = 'error'; }
		finally {
			clearTimeout(timeout);
			abort.signal.removeEventListener('abort',stop);
			checking = false;
		}
	}
</script>

<details>
	<summary>{id?'Perangkat dan layanan':'Device and services'}</summary>
	<div class="stack" aria-live="polite">
		<p>Rust / WASM · {rt.engine ? (id?'siap':'ready') : rt.error ? (id?'gagal dimuat':'load failed') : (id?'memuat…':'loading…')}</p>
		{#if !rt.engine && rt.error}<button class="btn small" onclick={initEngine}>{id?'Muat ulang mesin':'Retry engine'}</button>{/if}
		<p>Convex · {!cloud.enabled ? (id?'nonaktif':'disabled') : !cloud.signedIn ? (id?'mode tamu':'guest mode') : cloud.sync}</p>
		{#if cloud.signedIn && cloud.sync === 'error' && !storage.failed}
			<button class="btn small" onclick={pullOrPush}>{id?'Coba sinkron lagi':'Retry sync'}</button>
		{/if}
		<p>{id?'API Rust opsional':'Optional Rust API'} · {checking ? '…' : !api ? (id?'belum diperiksa':'not checked') : api === 'off' ? (id?'belum dikonfigurasi':'not configured') : api === 'error' ? (id?'tidak terjangkau':'unavailable') : api}</p>
		<button class="btn small" disabled={checking} onclick={probe}>{id?'Periksa API':'Check API'}</button>
		<p>{storage.failed ? (id?'Penyimpanan gagal. Ekspor cadangan sekarang.':'Save failed. Export a backup now.')
			: mode === 'persistent' ? (id?'Penyimpanan persisten aktif.':'Persistent storage enabled.')
			: mode === 'denied' ? (id?'Browser belum memberi izin penyimpanan persisten.':'Browser did not grant persistent storage.')
			: (id?'Simpan cadangan sebelum menghapus data situs atau berganti perangkat.':'Back up before clearing site data or switching devices.')}</p>
		{#if canPersist && mode !== 'persistent'}
			<button class="btn small" disabled={saving} onclick={protect}>{id?'Minta penyimpanan persisten':'Request persistent storage'}</button>
			<p class="muted">{id?'Mengurangi risiko data dihapus saat ruang menipis. Tetap buat cadangan.':'Reduces eviction under storage pressure. Keep a backup too.'}</p>
		{/if}
	</div>
</details>
<style>
	summary{cursor:pointer;font-weight:700}
	p{margin:0;font-size:.92rem}
	.stack{padding-block:.75rem;gap:.65rem}
</style>
