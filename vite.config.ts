import { deploymentAdapter } from './adapters.js';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: deploymentAdapter(),
			serviceWorker: { register: true, options: { updateViaCache: 'none' } },
			// Strict CSP: no third-party scripts; only Convex for data. Hashes/nonces are added by SvelteKit.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'wasm-unsafe-eval'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'connect-src': ['self', 'https://*.convex.cloud', 'wss://*.convex.cloud'],
					'font-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self', 'https://accounts.google.com'],
					'frame-ancestors': ['none'],
					'manifest-src': ['self'],
					'worker-src': ['self']
				}
			}
		})
	],
	test: {
		expect: { requireAssertions: true },
		environment: 'node',
		include: ['src/**/*.spec.ts', 'tests/**/*.spec.ts']
	}
});
