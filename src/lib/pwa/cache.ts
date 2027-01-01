// Match only our current namespace and the timestamp names used before TOT.
export function isAppCache(name: string) {
	return /^(?:tot-shell-|pp-)\d{10,16}$/.test(name);
}

export function obsoleteCaches(names: string[], active: string, shared: boolean, installing: boolean) {
	// Other windows can still be executing chunks from the previous release.
	if (shared || installing || !names.includes(active)) return [];
	return names.filter(name => name !== active && isAppCache(name));
}

export function offlineRoute(path: string, navigation: boolean) {
	if (path === '/app/__data.json') return 'data';
	if (!navigation) return null;
	if (path === '/app' || path === '/app/') return 'app';
	if (path === '/' || path === '/id' || path === '/id/' || path === '/en' || path === '/en/') return 'home';
	return null;
}
