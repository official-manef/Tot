import { expect, test } from 'vitest';
import { obsoleteCaches, offlineRoute } from './cache.ts';

const active = 'tot-shell-1797436108677';
const prior = ['pp-1797432356463', 'tot-shell-1797435868740'];
const names = [...prior, 'unrelated', 'pp-user-notes', 'tot-shell-backup', active];

test('delete only superseded TOT builds and the old timestamp namespace', () => {
	expect(obsoleteCaches(names, active, false, false)).toEqual(prior);
	expect(obsoleteCaches(names, 'missing', false, false)).toEqual([]);
});

test('protect other windows, installing workers and waiting updates', () => {
	expect(obsoleteCaches(names, active, true, false)).toEqual([]);
	expect(obsoleteCaches(names, active, false, true)).toEqual([]);
});

test('offline shell is restricted to app navigations and guest data', () => {
	expect(offlineRoute('/app', true)).toBe('app');
	expect(offlineRoute('/app/', true)).toBe('app');
	expect(offlineRoute('/app', false)).toBeNull();
	expect(offlineRoute('/app/__data.json', false)).toBe('data');
	expect(offlineRoute('/', true)).toBe('home');
	expect(offlineRoute('/id', true)).toBe('home');
	expect(offlineRoute('/en', true)).toBe('home');
	for (const route of ['/application','/auth/token','/api/tasks','/app/other','/auth/login']) {
		expect(offlineRoute(route, true)).toBeNull();
		expect(offlineRoute(route, false)).toBeNull();
	}
});
