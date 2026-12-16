import { test, expect } from 'vitest';
import { platform } from './platform.ts';

test('installation hints distinguish iOS, iPad desktop mode, Android and desktop', () => {
	expect(platform('iPhone',5)).toBe('ios');
	expect(platform('Macintosh',5)).toBe('ios');
	expect(platform('Macintosh',0)).toBe('other');
	expect(platform('Linux Android 16',5)).toBe('android');
	expect(platform('Windows',10)).toBe('other');
});
