const browser = typeof window !== 'undefined';
import type { Avatar } from './types';

import { COLORS, EMOJIS } from './avatars.js';

export { COLORS, EMOJIS };

const KEY = 'friendle:profile';

interface Profile {
	playerId: string;
	name: string;
	avatar: Avatar;
}

function load(): Profile {
	const fallback: Profile = {
		playerId: browser ? crypto.randomUUID() : '',
		name: '',
		avatar: {
			emoji: EMOJIS[Math.floor(Math.random() * EMOJIS.length)],
			color: COLORS[Math.floor(Math.random() * COLORS.length)]
		}
	};
	if (!browser) return fallback;
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
		if (saved?.playerId) return { ...fallback, ...saved };
	} catch {
		/* ignore broken storage */
	}
	return fallback;
}

/** The player's name and avatar, kept in localStorage so no login is needed. */
export const profile: Profile = $state(load());

export function saveProfile() {
	if (browser) localStorage.setItem(KEY, JSON.stringify(profile));
}
