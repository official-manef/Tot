<script lang="ts">
	let { celebrate = false, size = 80 }: { celebrate?: boolean; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 40 40" shape-rendering="crispEdges" aria-hidden="true" class:celebrate>
	<path fill="#30285a" opacity=".24" d="M10 35h20v2H10z"/>
	<g class="star">
		<path fill="#292049" d="M18 2h4v3h2v4h2v4h11v6h-3v3h-3v3h-2v4h2v6h-6v-2h-4v-2h-2v2h-4v2H9v-6h2v-4H9v-3H6v-3H3v-6h11V9h2V5h2z"/>
		<path fill="#ff963e" d="M19 5h2v2h1v4h2v4h11v3h-3v3h-3v2h-2v7h2v3h-3v-2h-4v-2h-4v2h-4v2h-3v-3h2v-7h-2v-2H8v-3H5v-3h11v-4h2V7h1z"/>
		<path fill="#ffdb57" d="M19 5h2v2h1v4h2v4h11v2h-4v2h-3v2h-3v4h-2v2h-6v1h-4v-5h-2v-2H8v-3H5v-3h11v-4h2V7h1z"/>
		<path fill="#fff7ae" d="M19 6h2v6h-2v3h-2v2H6v-2h10v-4h2V7h1z"/>
		<path fill="#ff7862" d="M12 22h4v2h-4zm12 0h4v2h-4z"/>
		<g fill="#291d46">
			{#if celebrate}
				<path d="M13 20h1v-2h3v2h1v1h-2v-1h-1v1h-2zm9 0h1v-2h3v2h1v1h-2v-1h-1v1h-2zM18 22h4v3h-4z"/>
			{:else}
				<path class="eyes" d="M14 18h3v4h-3zm9 0h3v4h-3z"/>
				<path d="M18 22h1v1h2v-1h1v2h-4z"/>
			{/if}
		</g>
	</g>
	<path class="shine" fill="#fff2a0" d="M5 4h2v2h2v2H7v2H5V8H3V6h2zm28 22h2v2h2v2h-2v2h-2v-2h-2v-2h2zM30 6h2v2h-2zM4 25h2v2H4z"/>
</svg>

<style>
	svg { display:block; overflow:visible; flex:none; }
	@media (prefers-reduced-motion:no-preference) {
		.star { animation:float 3.6s steps(6) infinite; transform-origin:50% 65%; }
		.eyes { animation:blink 5s steps(1) infinite; transform-origin:50% 50%; }
		.shine { animation:glint 2s steps(3) infinite; }
		.celebrate .star { animation:cheer .56s steps(9) both; }
		.celebrate .shine { animation:burst .65s ease-out; transform-origin:center; }
	}
	@keyframes glint { 50% { opacity:.32 } }
	@keyframes blink { 94% { transform:scaleY(.25) } 97% { transform:none } }
	@keyframes float { 50% { transform:translateY(-2px) } }
	@keyframes cheer { 15% { transform:scale(1.12,.8) } 52% { transform:translateY(-6px) rotate(10deg) } 80% { transform:rotate(-6deg) } }
	@keyframes burst { from { transform:scale(.5); opacity:0 } 60% { transform:scale(1.3) } }
</style>
