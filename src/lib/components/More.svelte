<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import Sheet from './Sheet.svelte';
	let {title, children}: {title:string; children:Snippet}=$props();
	const phone=new MediaQuery('(max-width: 960px)');
	let open=$state(false);
</script>
{#if phone.current}
	<button class="more" onclick={()=>open=true} aria-haspopup="dialog">{title}<span aria-hidden="true">↑</span></button>
	{#if open}
		<Sheet {title} close={()=>open=false}>{@render children()}</Sheet>
	{/if}
{:else}
	{@render children()}
{/if}
<style>
	.more {display:flex;align-items:center;justify-content:space-between;gap:.75rem;width:100%;min-height:48px;padding:.55rem .9rem;border:1px solid #d4c8ea;border-radius:14px;background:var(--card);font-weight:600;text-align:left}
	.more span {color:var(--primary);font-size:1.25rem}
</style>