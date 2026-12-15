import { ConvexError, v } from 'convex/values';
import { action, internalMutation, mutation } from './_generated/server';
import { internal } from './_generated/api';
import { owner } from './lib';
import { seal } from './crypto';
import { BYOK_PROVIDERS } from './providers';

const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;
const KEY = /^[!-~]{8,4096}$/;

/** Encrypts the key server-side and stores only ciphertext plus its last 4 characters. */
export const save = action({
	args: {
		provider: v.union(...BYOK_PROVIDERS.map((p) => v.literal(p))),
		model: v.string(),
		key: v.string()
	},
	handler: async (ctx, { provider, model, key }) => {
		const who = await owner(ctx);
		const m = model.trim();
		const k = key.trim();
		if (!MODEL.test(m)) throw new ConvexError('ID model tidak valid.');
		if (!KEY.test(k)) throw new ConvexError('Kunci API tidak valid.');
		let sealed;
		try {
			sealed = await seal(who, provider, k);
		} catch (e) {
			throw new ConvexError(e instanceof Error ? e.message : 'Enkripsi gagal.');
		}
		await ctx.runMutation(internal.byok.store, {
			owner: who,
			provider,
			model: m,
			...sealed,
			last4: k.slice(-4)
		});
		return { provider, model: m, last4: k.slice(-4) };
	}
});

export const store = internalMutation({
	args: {
		owner: v.string(),
		provider: v.string(),
		model: v.string(),
		ciphertext: v.string(),
		iv: v.string(),
		keyVersion: v.number(),
		last4: v.string()
	},
	handler: async (ctx, a) => {
		const row = await ctx.db
			.query('byokKeys')
			.withIndex('by_owner', (q) => q.eq('owner', a.owner))
			.unique();
		const doc = { ...a, updatedAt: Date.now() };
		if (row) await ctx.db.replace(row._id, doc);
		else await ctx.db.insert('byokKeys', doc);
	}
});

export const remove = mutation({
	args: {},
	handler: async (ctx) => {
		const who = await owner(ctx);
		const row = await ctx.db
			.query('byokKeys')
			.withIndex('by_owner', (q) => q.eq('owner', who))
			.unique();
		if (row) await ctx.db.delete(row._id);
	}
});
