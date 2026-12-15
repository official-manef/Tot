// Builds the Rust engine to WebAssembly and copies it to static/engine.wasm.
// The built file is committed so the web app builds without a Rust toolchain.
import { execFileSync } from 'node:child_process';
import { copyFileSync, statSync } from 'node:fs';

execFileSync(
	'cargo',
	['build', '--locked', '--release', '--target', 'wasm32-unknown-unknown', '--manifest-path', 'engine/Cargo.toml'],
	{ stdio: 'inherit' }
);
const out = 'engine/target/wasm32-unknown-unknown/release/pp_engine.wasm';
copyFileSync(out, 'static/engine.wasm');
console.log(`static/engine.wasm (${Math.round(statSync('static/engine.wasm').size / 1024)} KiB)`);
