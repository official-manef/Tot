<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';
	import { TAGS } from '#lib/content/tags.ts';
	import { parseTasks, taskPrompt, type TaskDraft } from '#lib/content/tasks.ts';
	import { app } from '#lib/state/app.svelte.ts';
	let { close, add }: { close:()=>void; add:(rows:TaskDraft[])=>void }=$props();
	const en=$derived(i18n.locale==='en');
	const keys=TAGS.map(t=>t.key);
	const prompt=$derived(taskPrompt(en,keys));
	let raw=$state('');
	let fallback=$state(false);
	let copied=$state(false);
	let invalid=$state(false);
	let choices=$state<(TaskDraft & {selected:boolean})[]>([]);
	let skipped=$state(0);
	const count=$derived(choices.filter(c=>c.selected).length);
	const remaining=$derived(60-app.items.length);
	async function copy(){
		try {await navigator.clipboard.writeText(prompt);copied=true;fallback=false}
		catch {fallback=true}
	}
	function preview(){
		invalid=false;
		try {
			const rows=parseTasks(raw,keys);
			const seen=new Set(app.items.filter(i=>i.active).map(i=>i.title.toLowerCase()));
			const unique=rows.filter(row=>{
				const key=row.title.toLowerCase();
				if(seen.has(key))return false;
				seen.add(key);
				return true;
			});
			skipped=rows.length-unique.length;
			choices=unique.map(r=>({...r,selected:true}));
			if(!choices.length)invalid=true;
		} catch {invalid=true}
	}
</script>
<Sheet title={en?'Import tasks':'Masukkan banyak tugas'} {close}>
	<div class="stack">
		{#if !choices.length}
			<div>
				<b>{en?'Have scattered notes?':'Catatan masih berantakan?'}</b>
				<p class="muted small">{en?'Copy the instructions to your AI, add notes without private data, then paste its JSON here. Nothing is sent automatically.':'Salin prompt ke AI pilihanmu. Tambahkan catatan tanpa data pribadi. AI akan menanyakan hal yang terlewat. Tempel JSON hasilnya di sini.'}</p>
				<button class="btn copy" onclick={copy}>{copied?(en?'Copied ✓':'Tersalin ✓'):(en?'Copy AI prompt':'Salin prompt AI')}</button>
				{#if fallback}<textarea readonly aria-label="Prompt" value={prompt} onfocus={(e)=>e.currentTarget.select()}></textarea>{/if}
			</div>
			<label class="field">{en?'Paste one task per line or JSON':'Tempel satu tugas per baris atau JSON'}
				<textarea bind:value={raw} oninput={()=>invalid=false} placeholder={en?'Send report\nWater plants':'Kirim laporan\nSiram tanaman'}></textarea>
			</label>
			{#if invalid}<p role="alert">{en?'No new tasks found. Check duplicates, JSON and field limits.':'Tidak ada tugas baru yang bisa dibaca. Periksa duplikat, JSON, dan batas kolom.'}</p>{/if}
			<button class="btn primary preview" disabled={!raw.trim()} onclick={preview}>{en?'Review tasks':'Periksa daftar'}</button>
		{:else}
			<p>{en?'Choose what to add':'Pilih tugas yang mau ditambahkan'} · {count}/{remaining} {en?'slots left':'slot tersisa'}</p>
			{#if skipped}<p class="muted small">{skipped} {en?'duplicates skipped':'duplikat dilewati'}</p>{/if}
			<div class="options">
				{#each choices as row (row.title)}
					<label><input type="checkbox" bind:checked={row.selected}/>
						<span>{row.title}
							{#if row.durationMin}<small> · {row.durationMin} min</small>{/if}
							{#if row.routine}<small> · {en?'Every':'Tiap'} {row.routine.every} {en?row.routine.unit+(row.routine.every===1?'':'s'):({day:'hari',week:'minggu',month:'bulan'})[row.routine.unit]}</small>{/if}
							{#if row.note}<small>{row.note}</small>{/if}
						</span>
					</label>
				{/each}
			</div>
			<div class="row"><button class="btn" onclick={()=>choices=[]}>{en?'Edit':'Ubah'}</button>
				<button class="btn primary apply" disabled={!count || count>remaining} onclick={()=>{add(choices.filter(c=>c.selected));close()}}>{en?'Add':'Tambah'} {count}</button>
			</div>
		{/if}
	</div>
</Sheet>
<style>
	.options {overflow:auto;max-height:45dvh;overscroll-behavior:contain}
	.options label {display:flex;align-items:center;gap:.85rem;padding:.65rem 0;border-bottom:1px solid #ded8ea;min-height:48px}
	input {flex:none;width:21px;height:21px;accent-color:var(--primary)}
	small {color:var(--muted-fg)}
	span small:last-child {display:block}
	.copy {width:100%}
</style>