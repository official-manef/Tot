import { ConvexError } from 'convex/values';

type Auth = { auth: { getUserIdentity(): Promise<{ tokenIdentifier: string } | null> } };

/** The verified owner of the request. Clients can never choose an owner. */
export async function owner(ctx: Auth): Promise<string> {
	const identity = await ctx.auth.getUserIdentity();
	if (!identity) throw new ConvexError('Sign in to continue.');
	return identity.tokenIdentifier;
}

export function utcDay(now = Date.now()): string {
	return new Date(now).toISOString().slice(0, 10);
}

export function intEnv(name: string, fallback: number, max: number): number {
	const raw = process.env[name];
	if (!raw) return fallback;
	const n = Number(raw);
	if (!Number.isInteger(n) || n < 0 || n > max) throw new Error(`${name} must be an integer 0..${max}`);
	return n;
}
