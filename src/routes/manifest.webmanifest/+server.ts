// Web app manifest. Served per request so the language follows the visitor.
export function GET({ locals }) {
	const en = locals.locale === 'en';
	const manifest = {
		id: '/app',
		name: en ? 'Pick Priorities' : 'Pilih Prioritas',
		short_name: en ? 'Priorities' : 'Prioritas',
		description: en
			? 'Rank your priorities with this-or-that, then focus with smart breaks.'
			: 'Urutkan prioritas dengan ini-atau-itu, lalu fokus dengan jeda yang cerdas.',
		lang: en ? 'en' : 'id',
		dir: 'ltr',
		start_url: '/app?source=pwa',
		scope: '/',
		display: 'standalone',
		display_override: ['window-controls-overlay', 'standalone'],
		orientation: 'any',
		background_color: '#fff6df',
		theme_color: '#fffdf9',
		categories: ['productivity', 'lifestyle', 'utilities'],
		icons: [
			{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
			{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
			{ src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
			{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }
		],
		screenshots: [
			{ src: '/screenshots/duel-wide.png', sizes: '1280x800', type: 'image/png', form_factor: 'wide', label: en ? 'Pick one of two' : 'Pilih satu dari dua' },
			{ src: '/screenshots/duel-narrow.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: en ? 'Live ranking on mobile' : 'Urutan langsung di HP' }
		],
		shortcuts: [
			{ name: en ? 'Pick priorities' : 'Pilih prioritas', url: '/app?stage=duel', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
			{ name: en ? 'Start focusing' : 'Mulai fokus', url: '/app?stage=fokus', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] }
		],
		prefer_related_applications: false
	};
	return new Response(JSON.stringify(manifest), {
		headers: { 'content-type': 'application/manifest+json', 'cache-control': 'private, max-age=3600', vary: 'Cookie' }
	});
}
