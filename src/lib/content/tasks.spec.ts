import { expect, test } from 'vitest';
import { exceedsPasteLimit, IMPORT_LIMIT, hasDuplicateTask, parseTasks, taskPrompt } from './tasks.ts';

test('paste size accounts for selected text and never truncates the draft', () => {
	const field = { value: 'abcd', selectionStart: 1, selectionEnd: 3 };
	expect(exceedsPasteLimit(field, 'x'.repeat(IMPORT_LIMIT - 2))).toBe(false);
	expect(exceedsPasteLimit(field, 'x'.repeat(IMPORT_LIMIT - 1))).toBe(true);
	const all = { ...field, selectionStart: 0, selectionEnd: 4 };
	expect(exceedsPasteLimit(all, 'x'.repeat(IMPORT_LIMIT))).toBe(false);
	expect(exceedsPasteLimit(all, 'x'.repeat(IMPORT_LIMIT + 1))).toBe(true);
	expect(field.value).toBe('abcd');
});

test('editing or splitting cannot create ambiguous names in a shared ranking', () => {
	const items = [
		{ id: 'a', title: 'Read book', active: true },
		{ id: 'b', title: 'Write draft', active: true },
		{ id: 'c', title: 'Walk', active: false }
	];
	expect(hasDuplicateTask(items, [' READ   book '], 'b')).toBe(true);
	expect(hasDuplicateTask(items, ['Plan trip', 'plan\tTRIP'], 'b')).toBe(true);
	expect(hasDuplicateTask(items, ['Read book', 'Walk'], 'a')).toBe(false);
	expect(hasDuplicateTask(items, ['Outline', 'Write draft'], 'a')).toBe(true);
});

test('plain text preserves meaningful initial numbers', () => {
	expect(parseTasks('2026 Roadmap\n2. Send report', []).map(item=>item.title)).toEqual(['2026 Roadmap', 'Send report']);
});

test('parse AI output, allow only known fields and tags', () => {
	const task = {title:'Review', tags:['kerja'], routine:{every:2,unit:'week'}, durationMin:25, note:'Bring notes'};
	const raw = JSON.stringify({items:[{...task, tags:['kerja','unknown'], active:false, id:'ignored'}]});
	expect(parseTasks(raw,['kerja'])).toEqual([task]);
	expect(parseTasks('```json\n'+raw+'\n```',['kerja'])).toEqual([task]);
});

test('reject invalid schedules, malformed data and too many tasks', () => {
	for (const fields of [{durationMin:0},{durationMin:1.5},{routine:{every:0,unit:'day'}},{routine:{every:1,unit:'oops'}}]) {
		expect(()=>parseTasks(JSON.stringify([{title:'test',...fields}]),[])).toThrow();
	}
	expect(()=>parseTasks('{"items":4}',[])).toThrow();
	expect(()=>parseTasks('A\n'.repeat(61),[])).toThrow();
	expect(taskPrompt(false,['kerja'])).toContain('lewati');
});

test('Dot reply with 19 tasks preserves notes and a daily routine through copy wrappers', () => {
	const items=Array.from({length:19},(_,i)=>({
		title:'Contoh '+i+' · A–B',tags:['kerja'],
		...(i<16?{note:'Periksa besok. '.repeat(10).trim()}:{}),
		...(i===14?{routine:{every:1,unit:'day'}}:{})
	}));
	const raw=JSON.stringify({items});
	for(const text of [raw, '\u200b'+raw+'\u200b', 'Daftarmu\n```json\n'+raw+'\n```\nSelesai.', 'Hasil\n'+raw+'\nSelesai.', JSON.stringify(raw),raw.replace(/"/g,'”')]){
		expect(parseTasks(text,['kerja'])).toEqual(items);
	}
});
test('distinguish backups, malformed JSON and indexed errors',()=>{
	expect(()=>parseTasks('{"version":2,"items":[],"decisions":[]}',[])).toThrow('backup');
	expect(()=>parseTasks('{"ranking":[]}',[])).toThrow('ranking');
	expect(()=>parseTasks('{"items":[',[])).toThrow('json');
	expect(()=>parseTasks('["valid",{"title":"x","routine":{"unit":"day","every":0}}]',[])).toThrow('routine:2');
	expect(()=>parseTasks('x'.repeat(256001),[])).toThrow('size');
	expect(parseTasks('{"tasks":["Test"]}',[])).toEqual([{title:'Test',tags:[]}]);
	expect(taskPrompt(false,[])).toContain('konteks percakapan');
});
