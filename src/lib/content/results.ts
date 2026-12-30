import { IMPORT_LIMIT, TASK_LIMIT, taskKey } from './tasks.ts';

// A copied result is a pretty-printed object. Only split a line break between
// two complete objects, never a new line before an entry in the ranking array.
export function mergeInput(mine: string[], raw: string) {
	if (raw.length > IMPORT_LIMIT) throw Error('size');
	const titles = new Map<string, string>();
	function normalize(rows: unknown) {
		if (!Array.isArray(rows) || !rows.length || rows.length > TASK_LIMIT) throw Error('shape');
		const seen = new Set<string>();
		return rows.map((row) => {
			const title = row?.title;
			if (typeof title !== 'string' || !title.trim() || title.length > 120) throw Error('title');
			const id = taskKey(title);
			if (seen.has(id)) throw Error('duplicate');
			seen.add(id);
			if (!titles.has(id)) titles.set(id, title);
			return id;
		});
	}
	const lists = [normalize(mine.map(title => ({ title })))];
	for (const block of raw.trim().split(/(?<=\})[ \t]*\r?\n\s*(?=\{)/)) {
		lists.push(normalize(JSON.parse(block)?.ranking));
	}
	return { lists, titles };
}
