import {
	AVATAR_STYLES,
	COLORS,
	isAvatarColor,
	isAvatarSeed,
	isAvatarStyle,
	pick,
	randomSeed
} from './avatars.ts';
import type { Avatar } from './types.ts';

const browser: boolean = typeof window !== 'undefined';
const KEY: string = 'friendle:profile';

export interface Profile {
	playerId: string;
	name: string;
	avatar: Avatar;
}

/** Reads a saved profile. localStorage can hold anything, so every field is checked. */
function parseSaved(raw: string | null): Partial<Profile> {
	let data: unknown;
	try {
		data = JSON.parse(raw ?? 'null');
	} catch {
		return {};
	}
	if (typeof data !== 'object' || data === null) return {};
	const saved: Record<string, unknown> = data as Record<string, unknown>;
	const out: Partial<Profile> = {};
	if (typeof saved.playerId === 'string') out.playerId = saved.playerId;
	if (typeof saved.name === 'string') out.name = saved.name;
	const avatar: unknown = saved.avatar;
	if (typeof avatar === 'object' && avatar !== null) {
		const a: Record<string, unknown> = avatar as Record<string, unknown>;
		// Profiles saved before the DiceBear avatars only had an emoji; they get a new random avatar.
		if (isAvatarStyle(a.style) && isAvatarSeed(a.seed) && isAvatarColor(a.color)) {
			out.avatar = { style: a.style, seed: a.seed, color: a.color };
		}
	}
	return out;
}

function load(): Profile {
	const fallback: Profile = {
		playerId: browser ? crypto.randomUUID() : '',
		name: '',
		avatar: browser
			? { style: pick(AVATAR_STYLES), seed: randomSeed(), color: pick(COLORS) }
			: { style: AVATAR_STYLES[0], seed: 'friendle', color: COLORS[0] }
	};
	if (!browser) return fallback;
	const saved: Partial<Profile> = parseSaved(localStorage.getItem(KEY));
	return saved.playerId ? { ...fallback, ...saved } : fallback;
}

/** The player's name and avatar, kept in localStorage so no login is needed. */
export const profile: Profile = $state(load());

export function saveProfile(): void {
	if (browser) localStorage.setItem(KEY, JSON.stringify(profile));
}
