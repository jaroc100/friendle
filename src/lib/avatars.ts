// Avatar definitions shared by the client (picker, rendering) and the server (input validation).
// Avatars are drawn with DiceBear (https://www.dicebear.com). Only CC0 styles are used,
// so no attribution is required; credits are still listed in CREDITS.md.

export const AVATAR_STYLES = ['thumbs', 'critters', 'moods', 'bears', 'cats', 'pixel-art'] as const;

export type AvatarStyle = (typeof AVATAR_STYLES)[number];

export const STYLE_LABELS: Readonly<Record<AvatarStyle, string>> = {
	thumbs: 'Thumbs',
	critters: 'Critters',
	moods: 'Moods',
	bears: 'Bears',
	cats: 'Cats',
	'pixel-art': 'Pixel'
};

export const COLORS: readonly string[] = [
	'#7c5cff',
	'#ff5c8a',
	'#ff8a3d',
	'#f2c230',
	'#2fbf71',
	'#1fb5c9',
	'#3d7bff',
	'#9a6b4f'
];

const SEED_ALPHABET: string = 'abcdefghijkmnopqrstuvwxyz23456789';
const SEED_PATTERN: RegExp = /^[a-z0-9]{6,24}$/;

export function isAvatarStyle(value: unknown): value is AvatarStyle {
	return typeof value === 'string' && (AVATAR_STYLES as readonly string[]).includes(value);
}

export function isAvatarSeed(value: unknown): value is string {
	return typeof value === 'string' && SEED_PATTERN.test(value);
}

export function isAvatarColor(value: unknown): value is string {
	return typeof value === 'string' && COLORS.includes(value);
}

/** A random seed; the same seed and style always draw the same avatar. */
export function randomSeed(): string {
	const bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(10));
	return Array.from(bytes, (b: number): string => SEED_ALPHABET[b % SEED_ALPHABET.length]).join('');
}

export function pick<T>(list: readonly T[]): T {
	return list[Math.floor(Math.random() * list.length)];
}
