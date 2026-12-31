<script lang="ts">
	import { onMount, tick } from 'svelte';
	import Sheet from './Sheet.svelte';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';
	import { TAGS } from '#lib/content/tags.ts';
	import { looksLikeTasks, parseTasks, taskPrompt, explainImport, exceedsPasteLimit, taskKey, TASK_LIMIT, IMPORT_LIMIT, type TaskDraft } from '#lib/content/tasks.ts';
	import { app } from '#lib/state/app.svelte.ts';

	let { initial='', close, add }: {initial?:string; close:()=>void; add:(rows:TaskDraft[])=>void}=$props();
	const en=$derived(i18n.locale==='en');
	const keys=TAGS.map(t=>t.key);
	const prompt=$derived(taskPrompt(en,keys));
	let raw=$state('');
	let fallback=$state(false);
	let copied=$state(false);
	let error=$state('');
	let choices=$state<(TaskDraft & {selected:boolean})[]>([]);
	let skipped=$state(0);
	let input=$state<HTMLTextAreaElement>();
	let picker=$state<HTMLInputElement>();
	let heading=$state<HTMLParagraphElement>();
	const count=$derived(choices.filter(c=>c.selected).length);
	const remaining=$derived(Math.max(0,TASK_LIMIT-app.items.length));
	onMount(() => {
		if (initial.length > IMPORT_LIMIT) error = 'size';
		else if (initial) { raw = initial; preview(); }
	});
	async function copy(){
		try {await navigator.clipboard.writeText(prompt);copied=true;fallback=false}
		catch {fallback=true}
	}
	function pasted(e: ClipboardEvent & { currentTarget: HTMLTextAreaElement }) {
		const text=e.clipboardData?.getData('text/plain');
		if (!text) return;
		if (exceedsPasteLimit(e.currentTarget, text)) {
			e.preventDefault();
			error = 'size';
			return;
		}
		if (!looksLikeTasks(text) && !text.trimStart().startsWith('{')) return;
		if (raw && input && input.selectionEnd-input.selectionStart!==raw.length) return;
		e.preventDefault();
		raw=text;
		preview();
	}
	function preview(){
		error='';
		try {
			const rows=parseTasks(raw,keys);
			const seen=new Set(app.items.filter(i=>i.active).map(i=>taskKey(i.title)));
			const unique=rows.filter(row=>{
				const key=taskKey(row.title);
				if(seen.has(key))return false;
				seen.add(key);
				return true;
			});
			skipped=rows.length-unique.length;
			if(!unique.length){error='duplicate';return}
			input?.blur();
			choices=unique.map((r,i)=>({...r,selected:i<remaining}));
			void tick().then(()=>heading?.focus({preventScroll:true}));
		} catch(e){error=e instanceof Error?e.message:'json'}
	}
	async function readFile(){
		if(!picker)return;
		const file=picker.files?.[0];
		if (!file) return;
		picker.value='';
		if (file.size>IMPORT_LIMIT){error='size';return}
		if (!/\.(json|txt)$/i.test(file.name)){error='file';return}
		try {raw=await file.text();preview()}catch{error='file'}
	}
</script>
<Sheet title={en?'Import tasks':'Masukkan banyak tugas'} {close}>
	<div class="stack">
		{#if !choices.length}
			<label class="field">{en?'Paste JSON from Dot or one task per line':'Tempel JSON dari Dot atau satu tugas per baris'}
				<textarea bind:this={input} bind:value={raw} spellcheck="false" autocorrect="off" autocapitalize="off"
					onpaste={pasted} oninput={()=>error=''} placeholder={en?'Send report\nWater plants':'Kirim laporan\nSiram tanaman'}></textarea>
			</label>
			{#if error}<p class="err" role="alert">{explainImport(error,en)}</p>{/if}
			<div class="actions">
				<input bind:this={picker} type="file" accept=".json,.txt,application/json,text/plain" hidden onchange={readFile}/>
				<button class="btn file" onclick={()=>picker?.click()}>{en?'Open file':'Buka file'}</button>
				<button class="btn primary preview" disabled={!raw.trim()} onclick={preview}>{en?'Review tasks':'Periksa daftar'}</button>
			</div>
			<p class="muted small">{en?'Nothing is saved until you confirm.':'Tugas baru disimpan setelah kamu menekan Tambah.'}</p>
			<div>
				<b>{en?'Need a list from Dot?':'Belum punya daftar dari Dot?'}</b>
				<p class="muted small">{en?'Ask your AI to find unfinished tasks in your conversation. Copy its JSON back here.':'Salin prompt ke Dot. Minta Dot merangkum pekerjaan yang masih terbuka dari obrolanmu. Tempel jawabannya di atas.'}</p>
				<button class="btn copy" onclick={copy}>{copied?(en?'Copied ✓':'Tersalin ✓'):(en?'Copy AI prompt':'Salin prompt AI')}</button>
				{#if fallback}<textarea readonly aria-label="Prompt" value={prompt} onfocus={(e)=>e.currentTarget.select()}></textarea>{/if}
			</div>
		{:else}
			<p bind:this={heading} tabindex="-1" class="summary">{count} {en?'of':'dari'} {choices.length} {en?'selected':'tugas dipilih'} · {remaining} {en?'slots left':'slot tersisa'}</p>
			{#if skipped}<p class="muted small">{skipped} {en?'duplicates skipped':'duplikat dilewati'}</p>{/if}
			{#if choices.length>remaining}
				<p class="small" role="status">{en?'Up to 60 tasks including deferred ones. Choose only what fits.':'Maksimal 60 tugas termasuk yang ditunda. Pilih sesuai sisa slot.'}</p>
			{/if}
			<div class="options">
				{#each choices as row (row.title)}
					<label><input type="checkbox" bind:checked={row.selected} disabled={!row.selected && count>=remaining}/>
						<span>{row.title}
							{#if row.durationMin}<small> · {row.durationMin} min</small>{/if}
							{#if row.routine}<small> · {en?'Every':'Tiap'} {row.routine.every} {en?row.routine.unit+(row.routine.every===1?'':'s'):({day:'hari',week:'minggu',month:'bulan'})[row.routine.unit]}</small>{/if}
							{#if row.note}<small class="note">{row.note}</small>{/if}
						</span>
					</label>
				{/each}
			</div>
			<div class="actions">
				<button class="btn" onclick={()=>choices=[]}>{en?'Edit':'Ubah'}</button>
				<button class="btn primary apply" disabled={!count || count>remaining} onclick={()=>{add(choices.filter(c=>c.selected));close()}}>{en?'Add':'Tambah'} {count}</button>
			</div>
		{/if}
	</div>
</Sheet>
<style>
	.stack {gap:.8rem}
	.stack p {margin:0}
	.options {overflow:auto;max-height:min(48dvh,calc(var(--tot-h,100dvh) - 265px));min-height:80px;overscroll-behavior:contain}
	.options label {display:flex;align-items:center;gap:.85rem;padding:.65rem 0;border-bottom:1px solid #ded8ea;min-height:48px}
	.options span {min-width:0;overflow-wrap:anywhere}
	.options input {flex:none;width:22px;height:22px;accent-color:var(--primary)}
	.summary {font-weight:600;outline:none}
	.actions {display:grid;grid-template-columns:auto minmax(0,1fr);gap:.7rem}
	.actions button {padding:.6rem .85rem}
	.err {color:var(--bad)}
	small {color:var(--muted-fg)}
	.note {display:block}
	.copy {width:100%;margin-top:.65rem}
</style>
