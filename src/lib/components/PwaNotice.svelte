<script lang="ts">
	import { onMount } from 'svelte';
	import { app, storage } from '#lib/state/app.svelte.ts';
	import { cloud } from '#lib/state/cloud.svelte.ts';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';
	import { applyUpdate, monitor, pwa, trackEditing } from '#lib/pwa/client.svelte.ts';
	import Spark from './Spark.svelte';

	onMount(monitor);
	$effect(() => {
		if (pwa.pending || pwa.updated) return trackEditing();
	});
	const id = $derived(i18n.locale === 'id');
</script>

{#if storage.failed}
	<p class="warning" role="alert">{id ? 'Tugas belum tersimpan di perangkat. Ekspor cadangan di Pengaturan sebelum menutup TOT.' : 'Changes could not be saved on this device. Export a backup in Settings before closing TOT.'}</p>
{:else if !pwa.editing && !app.run && !pwa.offline && cloud.sync !== 'syncing'}
	{#if pwa.pending && !pwa.snoozed}
		<div class="update" role="region" aria-label={id ? 'Pembaruan TOT' : 'TOT update'}>
			<Spark size={34} />
			<strong role="status">{pwa.feedback === 'error' ? (id ? 'Coba lagi' : 'Try again') : (id ? 'Versi baru siap' : 'Update ready')}</strong>
			<button class="later" disabled={pwa.applying} onclick={() => pwa.snoozed = true}>{id ? 'Nanti' : 'Later'}</button>
			<button class="btn primary apply-update" disabled={pwa.applying} onclick={applyUpdate}>
				{pwa.applying ? (id ? 'Memuat…' : 'Loading…') : (id ? 'Perbarui' : 'Update')}
			</button>
		</div>
	{:else if pwa.updated}
		<div class="updated" role="status"><Spark size={28} celebrate />{id ? 'TOT sudah diperbarui' : 'TOT updated'}</div>
	{/if}
{/if}

<style>
	.update,.updated,.warning{flex:none;align-self:center;width:min(34rem,calc(100% - 1.5rem));margin:.35rem auto .65rem;padding:.4rem .65rem;display:flex;align-items:center;gap:.55rem;background:#fff8dc;color:var(--fg);border:2px solid var(--line);border-radius:16px;box-shadow:0 3px var(--line);font-size:.94rem}
	strong{flex:1;line-height:1.15}
	button{font-weight:800;min-width:44px;min-height:44px;font-size:.95rem}
	.later{color:var(--primary-2);border:0;background:none;padding:.2rem}
	.apply-update{padding:.35rem .75rem;box-shadow:0 2px var(--line)}
	.updated{width:fit-content;background:#e1f9ea;font-weight:700}
	.warning{background:#ffebde}
	@media(max-width:380px){.update{gap:.45rem}.update :global(svg){display:none}}
	@media(prefers-reduced-motion:no-preference){
		.update,.updated{animation:arrive .2s ease-out}
		@keyframes arrive{from{opacity:0;transform:translateY(6px)}}
	}
</style>
