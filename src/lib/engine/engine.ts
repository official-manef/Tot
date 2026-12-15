// Loads the Rust engine (static/engine.wasm) and calls it with JSON.
// The same engine also runs behind the optional Rust API at POST /v1/engine.

import type { Analysis, BreakAdvice, MergeResult, Plan, Rhythm, ToneAdvice } from './types.ts';

interface Exports {
	memory: WebAssembly.Memory;
	pp_alloc(len: number): number;
	pp_free(ptr: number, len: number): void;
	pp_call(ptr: number, len: number): number;
	pp_out_len(): number;
}

export class Engine {
	#x: Exports;
	#enc = new TextEncoder();
	#dec = new TextDecoder();

	constructor(instance: WebAssembly.Instance) {
		this.#x = instance.exports as unknown as Exports;
	}

	static async fromBytes(bytes: BufferSource): Promise<Engine> {
		const { instance } = await WebAssembly.instantiate(bytes, {});
		return new Engine(instance);
	}

	call<T>(op: string, args: object = {}): T {
		const input = this.#enc.encode(JSON.stringify({ ...args, op }));
		const x = this.#x;
		const ptr = x.pp_alloc(input.length);
		new Uint8Array(x.memory.buffer, ptr, input.length).set(input);
		const out = x.pp_call(ptr, input.length);
		const len = x.pp_out_len();
		const text = this.#dec.decode(new Uint8Array(x.memory.buffer, out, len).slice());
		x.pp_free(ptr, input.length);
		x.pp_free(out, len);
		const res = JSON.parse(text) as { ok: boolean; data?: T; error?: string };
		if (!res.ok) throw new Error(res.error ?? 'engine error');
		return res.data as T;
	}

	analyze(args: object) {
		return this.call<Analysis>('analyze', args);
	}
	plan(args: object) {
		return this.call<Plan>('plan', args);
	}
	onBreak(args: object) {
		return this.call<BreakAdvice>('break', args);
	}
	tone(args: object) {
		return this.call<ToneAdvice>('tone', args);
	}
	merge(rankings: string[][]) {
		return this.call<MergeResult>('merge', { rankings });
	}
	rhythms() {
		return this.call<Rhythm[]>('rhythms');
	}
}

let loading: Promise<Engine> | null = null;

/** Browser loader; cached for the page's lifetime. */
export function loadEngine(fetcher: typeof fetch = fetch): Promise<Engine> {
	loading ??= fetcher('/engine.wasm')
		.then((r) => {
			if (!r.ok) throw new Error(`engine.wasm ${r.status}`);
			return r.arrayBuffer();
		})
		.then((b) => Engine.fromBytes(b))
		.catch((e) => {
			loading = null;
			throw e;
		});
	return loading;
}
