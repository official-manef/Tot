import { expect, test } from 'vitest';
import { parseTasks, taskPrompt } from './tasks.ts';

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
