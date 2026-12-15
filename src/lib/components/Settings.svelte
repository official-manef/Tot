<script lang="ts">
	import { PROVIDERS, aiReady, coach } from '#lib/ai/byok.ts';
	import { ai, app, fresh, resetAll, save } from '#lib/state/app.svelte.ts';
	import { QUOTE_COUNT } from '#lib/content/quotes.ts';
	let { close }: { close: () => void } = $props();

	let dialog: HTMLDialogElement;
	let test = $state('');
	let busy = $state(false);
	let backup = $state('');
	let msg = $state('');
	let confirmReset = $state(false);

	$effect(() => {
		dialog.showModal();
	});

	const hint = $derived(PROVIDERS.find((p) => p.key === ai.provider));

	async function tryAi() {
		busy = true;
		test = '';
		try {
			test = await coach(ai, 'seimbang', ['mencoba koneksi'], 'mengetes koneksi AI');
		} catch (e) {
			test = `Gagal: ${e instanceof Error ? e.message : e}`;
		} finally {
			busy = false;
		}
	}

	function exportAll() {
		backup = JSON.stringify($state.snapshot(app), null, 2);
		msg = 'Salin teks di bawah untuk cadangan.';
	}

	function importAll() {
		try {
			const j = JSON.parse(backup);
			if (j.version !== 2) throw new Error('Format bukan cadangan Pilih Prioritas v2');
			Object.assign(app, { ...fresh(), ...j });
			save();
			msg = 'Cadangan dipulihkan.';
		} catch (e) {
			msg = e instanceof Error ? e.message : String(e);
		}
	}
</script>

<dialog bind:this={dialog} onclose={close} aria-labelledby="set-title">
	<div class="stack">
		<div class="row">
			<h2 id="set-title">Pengaturan</h2>
			<span class="spacer"></span>
			<button class="btn ghost small" onclick={() => dialog.close()} aria-label="Tutup">✕</button>
		</div>

		<section class="stack">
			<h3>AI pakai kuncimu sendiri (opsional)</h3>
			<p class="muted small">
				Dipakai untuk “Tanya aku” (pertanyaan ini-atau-itu per item), “Pecah”, dan dorongan personal. Browser-mu
				memanggil penyedia langsung. Kunci hanya disimpan di memori tab ini, hilang saat dimuat ulang, dan tidak
				pernah dikirim ke server aplikasi ini. Biaya pemakaian mengikuti akun penyedia.
			</p>
			<label class="field"
				>Penyedia
				<select bind:value={ai.provider}>
					{#each PROVIDERS as p (p.key)}<option value={p.key}>{p.label}</option>{/each}
				</select>
			</label>
			<label class="field"
				>Model
				<input type="text" bind:value={ai.model} placeholder={hint?.modelHint} autocomplete="off" />
			</label>
			<label class="field"
				>Kunci API
				<input type="password" bind:value={ai.key} placeholder={hint?.keyHint} autocomplete="off" />
			</label>
			<div class="row">
				<button class="btn small" disabled={!aiReady(ai) || busy} onclick={tryAi}>{busy ? 'Mengetes…' : 'Tes'}</button>
				<button class="btn ghost small" onclick={() => ((ai.key = ''), (test = ''))}>Hapus kunci</button>
			</div>
			{#if test}<p class="small" role="status">{test}</p>{/if}
		</section>

		<section class="stack">
			<h3>Data di perangkat ini</h3>
			<div class="row">
				<button class="btn small" onclick={exportAll}>Ekspor cadangan</button>
				<button class="btn small" onclick={importAll} disabled={!backup.trim()}>Pulihkan dari teks</button>
			</div>
			<textarea bind:value={backup} aria-label="Cadangan JSON" placeholder="Tempel cadangan di sini untuk memulihkan"
			></textarea>
			{#if msg}<p class="small" role="status">{msg}</p>{/if}
			{#if confirmReset}
				<div class="row">
					<span class="small">Hapus semua item, jawaban, XP, dan profil?</span>
					<button class="btn small danger" onclick={() => (resetAll(), (confirmReset = false), dialog.close())}
						>Ya, hapus</button
					>
					<button class="btn small" onclick={() => (confirmReset = false)}>Batal</button>
				</div>
			{:else}
				<button class="btn small" onclick={() => (confirmReset = true)}>Mulai dari nol…</button>
			{/if}
		</section>

		<p class="muted small">
			Mesin hitung Rust (WASM): Bradley–Terry–Davidson Bayesian, pemilihan pertanyaan berbasis informasi, cek tiap 5
			jawaban. {QUOTE_COUNT} kutipan dalam 3 nada.
		</p>
	</div>
</dialog>

<style>
	dialog {
		width: min(36rem, calc(100vw - 2rem));
		max-height: calc(100vh - 2rem);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--bg);
		color: var(--fg);
		padding: 1.25rem;
	}
	dialog::backdrop {
		background: oklch(0 0 0 / 45%);
	}
	.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
</style>
