// AES-256-GCM for BYOK keys. The master key lives only in the Convex env (BYOK_ENCRYPTION_KEY,
// 32 random bytes, base64url). Ciphertexts are bound to their owner and provider with
// additional authenticated data, so a row copied to another account cannot be decrypted.

export const KEY_VERSION = 1;

function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
	const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
	const bin = atob(b64);
	return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function bytesToB64(b: Uint8Array): string {
	let s = '';
	for (const x of b) s += String.fromCharCode(x);
	return btoa(s);
}

export function b64ToBytes(s: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function masterKey(): Promise<CryptoKey> {
	const raw = process.env.BYOK_ENCRYPTION_KEY;
	if (!raw) throw new Error('BYOK belum diaktifkan di server (BYOK_ENCRYPTION_KEY kosong).');
	const bytes = b64urlToBytes(raw);
	if (bytes.length !== 32) throw new Error('BYOK_ENCRYPTION_KEY harus 32 byte (base64url).');
	return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

const aad = (owner: string, provider: string) => new TextEncoder().encode(`v${KEY_VERSION}|${owner}|${provider}`);

export async function seal(owner: string, provider: string, secret: string) {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ct = await crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv, additionalData: aad(owner, provider) },
		await masterKey(),
		new TextEncoder().encode(secret)
	);
	return { ciphertext: bytesToB64(new Uint8Array(ct)), iv: bytesToB64(iv), keyVersion: KEY_VERSION };
}

export async function open(owner: string, provider: string, row: { ciphertext: string; iv: string }) {
	const pt = await crypto.subtle.decrypt(
		{ name: 'AES-GCM', iv: b64ToBytes(row.iv), additionalData: aad(owner, provider) },
		await masterKey(),
		b64ToBytes(row.ciphertext)
	);
	return new TextDecoder().decode(pt);
}
