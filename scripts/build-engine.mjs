// Builds the Rust engine to WebAssembly and copies it to static/engine.wasm.
// The built file is committed so the web app builds without a Rust toolchain.
import { execFileSync } from 'node:child_process';
import { copyFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

// Remap absolute paths so the .wasm is byte-identical on every machine (CI checks this).
const cargoHome = process.env.CARGO_HOME ?? join(homedir(), '.cargo');
const remap = [`--remap-path-prefix=${resolve('.')}=/src`, `--remap-path-prefix=${cargoHome}=/cargo`];
const env = { ...process.env, CARGO_ENCODED_RUSTFLAGS: remap.join('\x1f') };

execFileSync(
	'cargo',
	['build', '--locked', '--release', '--target', 'wasm32-unknown-unknown', '--manifest-path', 'engine/Cargo.toml'],
	{ stdio: 'inherit', env }
);
const out = 'engine/target/wasm32-unknown-unknown/release/pp_engine.wasm';
copyFileSync(out, 'static/engine.wasm');
console.log(`static/engine.wasm (${Math.round(statSync('static/engine.wasm').size / 1024)} KiB)`);
