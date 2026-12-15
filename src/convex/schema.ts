import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
	// One saved app state per account (items, answers, profile, XP). Owner = verified tokenIdentifier.
	states: defineTable({
		owner: v.string(),
		data: v.string(),
		updatedAt: v.number()
	}).index('by_owner', ['owner']),

	// Per-account AI usage per UTC day, for quotas.
	aiUsage: defineTable({
		owner: v.string(),
		day: v.string(),
		defaultCount: v.number(),
		byokCount: v.number(),
		minuteStart: v.number(),
		minuteCount: v.number()
	}).index('by_owner_day', ['owner', 'day']),

	// Whole-app default-AI usage per UTC day: a hard cost ceiling for the shared key.
	aiGlobal: defineTable({ day: v.string(), count: v.number() }).index('by_day', ['day']),

	// BYOK keys, AES-256-GCM encrypted with BYOK_ENCRYPTION_KEY; never returned to clients.
	byokKeys: defineTable({
		owner: v.string(),
		provider: v.string(),
		model: v.string(),
		ciphertext: v.string(),
		iv: v.string(),
		keyVersion: v.number(),
		last4: v.string(),
		updatedAt: v.number()
	}).index('by_owner', ['owner'])
});
