/** Formats a duration as m:ss, e.g. 42 300 ms → "0:42", 125 000 ms → "2:05". */
export function formatTime(ms: number): string {
	const total: number = Math.max(0, Math.floor(ms / 1000));
	const minutes: number = Math.floor(total / 60);
	const seconds: number = total % 60;
	return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
