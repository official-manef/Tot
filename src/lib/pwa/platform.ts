export function platform(ua: string, touches: number) {
	if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touches > 1)) return 'ios';
	return /Android/i.test(ua) ? 'android' : 'other';
}
