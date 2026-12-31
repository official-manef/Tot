<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';
	import { cloud } from '#lib/state/cloud.svelte.ts';
	let { title, close, children, actions }: { title:string; close:()=>void; children:Snippet; actions?:Snippet } = $props();
	const masked = $derived(cloud.signedIn && cloud.masked);
	let panel: HTMLDialogElement;
	let mounted = false;
	let start = 0;
	let drag = $state(0);
	let moved = false;
	onMount(() => {
		const origin = document.activeElement;
		mounted = true;
		if (!masked) panel.showModal();
		return () => {
			mounted = false;
			panel?.close();
			if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll:true });
		};
	});
	$effect(() => {
		if (masked) {
			drag = 0;
			return;
		}
		if (mounted && panel && !panel.open) {
			try { panel.showModal(); } catch {}
		}
	});
	function down(e:PointerEvent) {
		if (masked) return;
		start = e.clientY;
		moved = false;
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}
	function move(e:PointerEvent) {
		if (masked || !(e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) return;
		drag = Math.max(0, e.clientY-start);
		if (Math.abs(e.clientY-start) > 5) moved = true;
	}
</script>

<dialog bind:this={panel} class="sheet" class:masked inert={masked} aria-hidden={masked ? 'true' : undefined} aria-label={title} oncancel={(e)=>{e.preventDefault();if(!masked) close()}}
	onpointerdown={(e)=>{if(!masked && e.target === panel && e.clientY < panel.getBoundingClientRect().top) close()}}
	style:transform={drag ? 'translateY('+drag+'px)' : undefined}>
	<header>
		<button class="grip" aria-label={i18n.locale==='id'?'Tutup panel':'Close panel'}
			onpointerdown={down} onpointermove={move}
			onpointercancel={()=>{drag=0;moved=true}}
			onpointerup={()=>{if(!masked && drag>52) close();drag=0}}
			onclick={(e)=>{if(!masked && (!moved || !e.detail)) close()}}><span></span></button>
		<h2>{title}</h2>
		<button class="close" aria-label={i18n.locale==='id'?'Tutup':'Close'} onclick={()=>{if(!masked) close()}}>✕</button>
	</header>
	<div class="content">{@render children()}</div>
	{#if actions}<footer>{@render actions()}</footer>{/if}
</dialog>
<style>
	.sheet {position:fixed;inset:var(--tot-y,0px) 0 auto;margin:auto auto 0;top:auto;bottom:var(--tot-bottom,0px);
		width:min(100%,36rem);max-width:100%;max-height:calc(var(--tot-h,100dvh) - env(safe-area-inset-top) - 12px);
		padding:0;color:var(--fg);background:var(--card);border:0;border-radius:24px 24px 0 0;box-shadow:0 -4px 36px #23134324;overflow:hidden}
	.sheet[open]{display:flex;flex-direction:column}
	.sheet.masked{visibility:hidden;pointer-events:none}
	.sheet.masked::backdrop{visibility:hidden}
	.sheet::backdrop {touch-action:pinch-zoom;background:#24193970}
	header {touch-action:pinch-zoom;position:relative;flex:none;display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:12px 12px 6px 20px;border-bottom:1px solid #ddd6e9}
	h2 {font:800 1.22rem/1.25 var(--font);margin:0;min-width:0;pointer-events:none}
	button {background:none;border:0;min-height:44px;min-width:44px}
	.grip {position:absolute;left:25%;top:0;width:50%;touch-action:none;cursor:grab;user-select:none;-webkit-touch-callout:none}
	.grip:focus-visible {outline:none}
	.grip:focus-visible span {outline:3px solid var(--ring);outline-offset:2px}
	.grip span {position:absolute;top:7px;left:50%;transform:translateX(-50%);width:38px;height:5px;background:#ac9ebf;border-radius:8px}
	.close {border-radius:50%;font-size:1.15rem}
	footer {touch-action:pinch-zoom;flex:none;display:grid;border-top:1px solid #ddd6e9;padding:.65rem max(1rem,env(safe-area-inset-right)) calc(1rem + env(safe-area-inset-bottom)) max(1rem,env(safe-area-inset-left))}
	.content:has(+ footer) {padding-bottom:1rem}
	.content {overflow-y:auto;min-height:0;overscroll-behavior:none;scroll-padding:16px;padding:1rem max(1rem,env(safe-area-inset-right)) calc(1.25rem + env(safe-area-inset-bottom)) max(1rem,env(safe-area-inset-left))}
	@media(min-width:961px){.sheet{inset:0;margin:auto;border-radius:22px;max-height:85dvh}.grip{display:none}}
	@media(prefers-reduced-motion:no-preference){.sheet[open]{animation:slide .18s ease-out}}
	@keyframes slide {from{transform:translateY(22px);opacity:.4}}
</style>
