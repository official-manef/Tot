<script lang="ts">
	import Spark from './Spark.svelte';
	const trees = [[-4,79,2],[15,88,1],[27,83,1.4],[49,93,1],[188,89,1],[206,84,1.4],[229,75,2]];
</script>

<div class="world" aria-hidden="true">
	<svg viewBox="0 0 240 128" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges">
		<path fill="#423782" d="M0 0h240v128H0z"/>
		<path fill="#6355b6" d="M0 13h240v115H0z"/>
		<path fill="#8a76de" d="M0 33h240v95H0z"/>
		<path fill="#bf99ed" d="M0 52h240v76H0z"/>
		<path fill="#ffb3be" d="M0 68h240v60H0z"/>
		<path fill="#ffdaab" d="M0 79h240v49H0z"/>
		{#each [12,20,38,51,66,77,92,106,122,148,165,179,194,214,225] as x}
			<path fill="#fff5cb" transform="translate({x} {3+(x*31)%45})" d={x%3 ? 'M0 0h1v1H0z':'M0 0h1v2h2v1H1v2H0V3h-2V2h2z'}/>
		{/each}
		<g fill="#ffd0df">
			<path d="M0 50h7v-5h11v-4h13v4h6v4h12v3h15v3H0zM158 61h13v-4h9v-6h13v3h7v4h17v3h23v4h-82z"/>
			<path opacity=".6" d="M162 27h11v-3h6v-4h14v4h8v3h8v2h-47zM37 66h36v2H37z"/>
		</g>
		{#each [0,1] as side}
			<g transform={side ? 'translate(240 9) scale(-1 1)' : ''}>
				<path fill="#9e79b5" d="M0 68h15v5h9v-6h8v-6h8v6h6v5h7v6h9v-4h8v-5h6v5h6v5h8v6h14v5h16v25H0z"/>
				<path fill="#594a94" d="M0 62h9v5h7v6h7v7h7v4h12v-4h10v6h9v5h12v5h20v24H0z"/>
			</g>
		{/each}
		<path fill="#8575dc" d="M60 98h120v30H60z"/>
		<path fill="#ffcedf" d="M85 99h48v1H85zm35 4h46v1h-46zm-35 3h17v1H85zm12 7h31v1H97zm34 6h14v1h-14z"/>
		{#each trees as [x,y,s]}
			<g transform="translate({x} {y}) scale({s})">
				<path fill="#302b61" d="M-1-20h2v4h2v4h2v3H3v2h3v4h2v3H5v2h4v4h2v3H2v9h-4V9h-9V6h2V2h4V0h-3v-3h2v-4h3v-2h-2v-3h2v-4h2z"/>
			</g>
		{/each}
		<path fill="#24204b" d="M0 96h27v4h18v5h17v6h17v6h11v11H0zm240 0h-19v6h-31v5h-19v6h-17v9h-10v6h96z"/>
		<path fill="#27204e" d="M81 86h78v10h-6v6h-9v6h-12v5h-21v-4H97v-6h-9v-6h-7z"/>
		<path fill="#875880" d="M85 92h70v3h-6v5h-9v5h-9v4h-9v-4h-7v-5h-14v-3H85z"/>
		<path fill="#258782" d="M81 86h78v6h-8v3h-12v-3h-17v4h-9v-4H90v2h-9z"/>
		<path fill="#72efb4" d="M81 85h6v-3h9v3h44v-3h10v3h9v4H81z"/>
		<path fill="#ffe998" d="M91 79h3v3h-3zm54 0h3v3h-3zm7 3h2v2h-2zm-51 2h2v2h-2z"/>
	</svg>
	<div class="guide"><Spark size={148}/></div>
</div>
<style>
	.world { position:relative; overflow:hidden; aspect-ratio:240/128; background:#6355b6 }
	.world > svg { width:100%;height:100%;display:block }
	.guide { position:absolute; width:31%;left:34.5%;bottom:29% }
	.guide :global(svg){width:100%;height:auto}
</style>
