// Optional local production smoke test. Run with Playwright + Chromium installed:
// DEPLOY_TARGET=node bun run build && HOST=127.0.0.1 PORT=4281 node build
// In a second terminal, run node docs/mobile-qa/regression.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://127.0.0.1:' + (process.env.PORT ?? '4281');
const browser = await chromium.launch({ channel: 'chromium' });
const viewport = { width: 375, height: 667 };
const page = await browser.newPage({ viewport, locale: 'id-ID', isMobile: true, hasTouch: true });
const failures = [];
page.on('pageerror', (error) => failures.push(error.message));
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('pilih-prioritas:v2')));
const open = async () => {
	await page.goto(origin + '/app?start=list');
	await page.locator('form.add').waitFor();
};
const list = page.locator('ul.list');
const position = () => list.evaluate(node => node.scrollTop);

try {
	await open();
	await page.locator('.imports button').first().tap();
	await page.locator('dialog textarea').fill(Array.from({ length: 60 }, (_, i) => 'Task ' + (i + 1)).join('\n'));
	await page.locator('.preview').tap();
	await page.locator('.apply').tap();
	await page.waitForFunction(() => document.querySelector('ul.list')?.scrollTop > 0);
	await page.evaluate(() => document.fonts.ready);
	// Import scrolls the last row into view. Start this check at a known offset.
	await list.evaluate(node => node.scrollTop = node.scrollHeight);
	const offset = await position();
	const last = page.locator('.item .title').last();
	const taskY = await last.evaluate(el => el.getBoundingClientRect().top);
	await last.tap();
	await page.locator('dialog input[type=checkbox]').check();
	assert.equal(await position(), offset);
	const title = page.locator('dialog textarea[required]');
	await title.fill('Task  1');
	await page.locator('dialog summary').tap();
	await page.locator('dialog .content').evaluate(node => node.scrollTop = node.scrollHeight);
	await page.locator('dialog footer button').tap();
	await page.locator('#task-duplicate').waitFor();
	assert(await title.evaluate(el => el === document.activeElement && el.getBoundingClientRect().top > 0));
	await title.fill('Edited');
	await page.setViewportSize({ width: 375, height: 338 });
	await page.locator('dialog textarea').last().fill('Note');
	await page.locator('dialog footer button').tap();
	await page.locator('dialog').waitFor({ state: 'detached' });
	await page.setViewportSize(viewport);
	await page.waitForFunction(() => {
		const list = document.querySelector('ul.list');
		return list && list.scrollTop > 0 && document.documentElement.style.getPropertyValue('--tot-h') === innerHeight + 'px';
	});
	assert.equal(await position(), offset);
	assert.equal(await last.evaluate(el => el.getBoundingClientRect().top), taskY);
	assert(await last.evaluate(el => el === document.activeElement));
	assert.equal(await page.locator('main').evaluate(node => node.scrollTop), 0);
	assert.equal((await state()).items.at(-1).note, 'Note');
	console.log('Restored scrollTop, focused title Y', offset, taskY);

	// Isolate the second flow without altering a real profile.
	await page.evaluate(() => localStorage.removeItem('pilih-prioritas:v2'));
	await page.reload();
	for (const task of ['Task A', 'Task B']) {
		await page.locator('form.add input').fill(task);
		await page.locator('form.add input').press('Enter');
	}
	await page.locator('.dock button').tap();
	await page.locator('main .primary').tap();
	await page.locator('.pair .pick').first().waitFor();
	assert.equal(await page.locator('.pair .pick').count(), 2);
	await page.keyboard.press('ArrowRight');
	await page.locator('.arena .done').waitFor();
	await page.reload();
	await page.locator('.arena .done').waitFor();
	assert.equal((await state()).decisions.length, 1);
	assert.equal((await state()).items.length, 2);
	assert.deepEqual(failures, []);
	console.log('PASS dialog scroll, duplicate feedback, keyboard layout and two-task review');
} finally {
	await browser.close();
}
