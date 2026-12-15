<script lang="ts">
	import { t } from '#lib/i18n/i18n.svelte.ts';
	let {
		value,
		size = 220,
		stroke = 14,
		label = ''
	}: { value: number; size?: number; stroke?: number; label?: string } = $props();
	const r = $derived((size - stroke) / 2);
	const c = $derived(2 * Math.PI * r);
	const off = $derived(c * (1 - Math.min(1, Math.max(0, value))));
</script>

<svg width={size} height={size} viewBox="0 0 {size} {size}" role="img" aria-label={label}>
	<circle cx={size / 2} cy={size / 2} {r} fill="none" stroke="var(--muted)" stroke-width={stroke} />
	<circle
		cx={size / 2}
		cy={size / 2}
		{r}
		fill="none"
		stroke="var(--primary)"
		stroke-width={stroke}
		stroke-linecap="round"
		stroke-dasharray={c}
		stroke-dashoffset={off}
		transform="rotate(-90 {size / 2} {size / 2})"
		style="transition: stroke-dashoffset 900ms linear"
	/>
</svg>
