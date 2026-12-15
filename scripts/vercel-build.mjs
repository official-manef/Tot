// Vercel build: deploy Convex functions first (production only), then build SvelteKit.
// CONVEX_DEPLOY_KEY is a Vercel env var (Production, Sensitive). Preview builds never
// touch the production Convex deployment. Without the key the web build still runs.
import { execFileSync } from 'node:child_process';

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit', env: process.env });
const isProd = process.env.VERCEL_ENV === 'production';

if (process.env.CONVEX_DEPLOY_KEY && isProd) {
	console.log('Deploying Convex functions (production)…');
	run('node_modules/.bin/convex', ['deploy', '-y']);
} else {
	console.log(`Skipping Convex deploy (key ${process.env.CONVEX_DEPLOY_KEY ? 'present' : 'absent'}, env ${process.env.VERCEL_ENV ?? 'local'}).`);
}
run('node_modules/.bin/vite', ['build']);
