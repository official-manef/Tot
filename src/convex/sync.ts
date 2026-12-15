import { ConvexError, v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { owner } from './lib';

const MAX_BYTES = 400_000;

export const get = query({
	args: {},
	handler: async (ctx) => {
		const who = await owner(ctx);
		const row = await ctx.db
			.query('states')
			.withIndex('by_owner', (q) => q.eq('owner', who))
			.unique();
		return row ? { data: row.data, updatedAt: row.updatedAt } : null;
	}
});

/** Last-writer-wins by the client's updatedAt; an older write is ignored and the newer copy returned. */
export const put = mutation({
	args: { data: v.string(), updatedAt: v.number() },
	handler: async (ctx, { data, updatedAt }) => {
		const who = await owner(ctx);
		if (data.length > MAX_BYTES) throw new ConvexError('Data terlalu besar untuk disinkron.');
		let parsed: unknown;
		try {
			parsed = JSON.parse(data);
		} catch {
			throw new ConvexError('Data sinkron tidak valid.');
		}
		if (!parsed || typeof parsed !== 'object' || (parsed as { version?: unknown }).version !== 2)
			throw new ConvexError('Format data tidak dikenal.');
		if (!Number.isFinite(updatedAt) || updatedAt > Date.now() + 5 * 60_000)
			throw new ConvexError('Waktu perangkat tidak valid.');
		const row = await ctx.db
			.query('states')
			.withIndex('by_owner', (q) => q.eq('owner', who))
			.unique();
		if (row && row.updatedAt > updatedAt) return { accepted: false, data: row.data, updatedAt: row.updatedAt };
		if (row) await ctx.db.patch(row._id, { data, updatedAt });
		else await ctx.db.insert('states', { owner: who, data, updatedAt });
		return { accepted: true, data: null, updatedAt };
	}
});

export const clear = mutation({
	args: {},
	handler: async (ctx) => {
		const who = await owner(ctx);
		const row = await ctx.db
			.query('states')
			.withIndex('by_owner', (q) => q.eq('owner', who))
			.unique();
		if (row) await ctx.db.delete(row._id);
	}
});
