import { ConvexError, v } from 'convex/values';
import { action, internalMutation, internalQuery, query } from './_generated/server';
import { internal } from './_generated/api';
import { intEnv, owner, utcDay } from './lib';
import { buildPrompt, shape, TASKS, type Task } from './prompts';
import { complete, safeBaseUrl, type ByokProvider } from './providers';
import { open } from './crypto';

// Defaults keep the shared key cheap; each can be tuned in the Convex env.
export function limits() {
	return {
		userDaily: intEnv('AI_USER_DAILY', 20, 10_000),
		userPerMinute: intEnv('AI_USER_PER_MINUTE', 4, 600),
		globalDaily: intEnv('AI_GLOBAL_DAILY', 300, 1_000_000),
		byokDaily: intEnv('BYOK_USER_DAILY', 200, 100_000),
		byokPerMinute: intEnv('BYOK_USER_PER_MINUTE', 10, 600),
		maxTokens: intEnv('AI_MAX_OUTPUT_TOKENS', 600, 4_000)
	};
}

function defaultReady() {
	return Boolean(process.env.OLLAMA_API_KEY && process.env.OLLAMA_MODEL);
}

/** Atomically checks and consumes one request from the caller's quota. */
export const reserve = internalMutation({
	args: { owner: v.string(), mode: v.union(v.literal('default'), v.literal('byok')) },
	handler: async (ctx, { owner: who, mode }) => {
		const L = limits();
		const now = Date.now();
		const day = utcDay(now);
		let row = await ctx.db
			.query('aiUsage')
			.withIndex('by_owner_day', (q) => q.eq('owner', who).eq('day', day))
			.unique();
		if (!row) {
			const id = await ctx.db.insert('aiUsage', {
				owner: who,
				day,
				defaultCount: 0,
				byokCount: 0,
				minuteStart: now,
				minuteCount: 0
			});
			row = (await ctx.db.get(id))!;
		}
		const fresh = now - row.minuteStart >= 60_000;
		const minuteCount = fresh ? 0 : row.minuteCount;
		const perMinute = mode === 'default' ? L.userPerMinute : L.byokPerMinute;
		if (minuteCount >= perMinute) throw new ConvexError('Terlalu cepat. Tunggu sebentar lalu coba lagi.');
		if (mode === 'default') {
			if (row.defaultCount >= L.userDaily)
				throw new ConvexError(`Jatah AI bawaan hari ini habis (${L.userDaily}). Pakai kunci sendiri atau coba besok.`);
			const g = await ctx.db
				.query('aiGlobal')
				.withIndex('by_day', (q) => q.eq('day', day))
				.unique();
			if ((g?.count ?? 0) >= L.globalDaily)
				throw new ConvexError('AI bawaan sedang mencapai batas harian aplikasi. Coba besok atau pakai kunci sendiri.');
			if (g) await ctx.db.patch(g._id, { count: g.count + 1 });
			else await ctx.db.insert('aiGlobal', { day, count: 1 });
		} else if (row.byokCount >= L.byokDaily) {
			throw new ConvexError(`Batas harian kunci sendiri tercapai (${L.byokDaily}).`);
		}
		await ctx.db.patch(row._id, {
			defaultCount: row.defaultCount + (mode === 'default' ? 1 : 0),
			byokCount: row.byokCount + (mode === 'byok' ? 1 : 0),
			minuteStart: fresh ? now : row.minuteStart,
			minuteCount: minuteCount + 1
		});
	}
});

export const keyRow = internalQuery({
	args: { owner: v.string() },
	handler: (ctx, { owner: who }) =>
		ctx.db
			.query('byokKeys')
			.withIndex('by_owner', (q) => q.eq('owner', who))
			.unique()
});

const input = v.object({
	title: v.optional(v.string()),
	tags: v.optional(v.array(v.string())),
	tone: v.optional(v.string()),
	focus: v.optional(v.array(v.string())),
	context: v.optional(v.string())
});

export const run = action({
	args: {
		task: v.union(...TASKS.map((t) => v.literal(t))),
		mode: v.union(v.literal('default'), v.literal('byok')),
		input
	},
	handler: async (ctx, { task, mode, input: i }) => {
		const who = await owner(ctx);
		if ((i.title?.length ?? 0) > 200 || (i.tags?.length ?? 0) > 12 || (i.focus?.length ?? 0) > 5)
			throw new ConvexError('Masukan terlalu panjang.');
		let prompt: { system: string; user: string };
		try {
			prompt = buildPrompt(task as Task, i);
		} catch (e) {
			throw new ConvexError(e instanceof Error ? e.message : 'Masukan tidak valid.');
		}
		let call: { provider: ByokProvider; model: string; key: string; baseUrl?: string };
		if (mode === 'default') {
			if (!defaultReady()) throw new ConvexError('AI bawaan belum diaktifkan di server.');
			call = {
				provider: 'ollama',
				model: process.env.OLLAMA_MODEL!,
				key: process.env.OLLAMA_API_KEY!,
				baseUrl: safeBaseUrl(process.env.OLLAMA_BASE_URL)
			};
		} else {
			const row = await ctx.runQuery(internal.ai.keyRow, { owner: who });
			if (!row) throw new ConvexError('Simpan kunci API-mu dulu di Pengaturan.');
			const key = await open(who, row.provider, row);
			call = {
				provider: row.provider as ByokProvider,
				model: row.model,
				key,
				baseUrl: row.provider === 'ollama' ? safeBaseUrl(process.env.OLLAMA_BASE_URL) : undefined
			};
		}
		await ctx.runMutation(internal.ai.reserve, { owner: who, mode });
		try {
			const raw = await complete({ ...call, ...prompt, maxTokens: limits().maxTokens });
			return shape(task as Task, raw);
		} catch (e) {
			// Never echo a key; provider messages can include request details.
			const msg = (e instanceof Error ? e.message : String(e)).split(call.key).join('[key]').slice(0, 200);
			throw new ConvexError(`AI gagal: ${msg}`);
		}
	}
});

/** What the signed-in user can do with AI right now. Contains no secrets. */
export const status = query({
	args: {},
	handler: async (ctx) => {
		const who = await owner(ctx);
		const L = limits();
		const day = utcDay();
		const usage = await ctx.db
			.query('aiUsage')
			.withIndex('by_owner_day', (q) => q.eq('owner', who).eq('day', day))
			.unique();
		const key = await ctx.db
			.query('byokKeys')
			.withIndex('by_owner', (q) => q.eq('owner', who))
			.unique();
		return {
			defaultReady: defaultReady(),
			defaultModel: defaultReady() ? process.env.OLLAMA_MODEL! : null,
			defaultUsed: usage?.defaultCount ?? 0,
			defaultLimit: L.userDaily,
			byokReady: Boolean(process.env.BYOK_ENCRYPTION_KEY),
			byok: key ? { provider: key.provider, model: key.model, last4: key.last4, updatedAt: key.updatedAt } : null,
			byokUsed: usage?.byokCount ?? 0,
			byokLimit: L.byokDaily
		};
	}
});
