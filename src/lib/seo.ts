import type { Language } from './types.ts';

/**
 * Tags for search engines and link previews (iMessage, WhatsApp, Discord, Slack …).
 * They are put into the HTML on the server, because preview bots don't run JavaScript.
 */

interface PageText {
	title: string;
	description: string;
}

const HOME: Readonly<Record<Language, PageText>> = {
	en: {
		title: 'Friendle – Multiplayer word guessing with friends',
		description:
			'Create a room, share the code and guess the same five-letter word as your friends while their boards fill up live. Free, no sign-up, in English and German.'
	},
	de: {
		title: 'Friendle – Wörter raten mit Freunden im Multiplayer',
		description:
			'Raum erstellen, Code teilen und mit Freunden dasselbe Wort aus fünf Buchstaben erraten, während sich ihre Felder live füllen. Kostenlos, ohne Anmeldung, auf Deutsch und Englisch.'
	}
};

function roomText(lang: Language, code: string): PageText {
	return lang === 'de'
		? {
				title: `Spiel mit mir Friendle · Raum ${code}`,
				description:
					'Tippe, um beizutreten: Name und Avatar wählen, dann raten wir zusammen dasselbe Wort. Ohne Anmeldung.'
			}
		: {
				title: `Play Friendle with me · Room ${code}`,
				description:
					'Tap to join: pick a name and an avatar, then we guess the same word together. No sign-up needed.'
			};
}

const IMAGE_ALT: Readonly<Record<Language, string>> = {
	en: 'Friendle: letter tiles in green and yellow next to the Friendle logo',
	de: 'Friendle: Buchstabenfelder in Grün und Gelb neben dem Friendle-Logo'
};

const LOCALE: Readonly<Record<Language, string>> = { en: 'en_US', de: 'de_DE' };

/** Picks German when the visitor's first matching language is German, English otherwise. */
export function preferredLanguage(acceptLanguage: string | null): Language {
	for (const part of (acceptLanguage ?? '').split(',')) {
		const tag: string = part.trim().slice(0, 2).toLowerCase();
		if (tag === 'de' || tag === 'en') return tag;
	}
	return 'en';
}

function escape(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/"/g, '&quot;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}

export interface HeadOptions {
	origin: string;
	lang: Language;
	/** Room code for a room link, or null for the start page. */
	room: string | null;
}

/** Returns the tags as HTML for the document head. */
export function headTags({ origin, lang, room }: HeadOptions): string {
	const text: PageText = room ? roomText(lang, room) : HOME[lang];
	const url: string = room ? `${origin}/room/${room}` : `${origin}/`;
	const image: string = `${origin}/og.png`;
	const meta = (attr: 'name' | 'property', key: string, value: string): string =>
		`<meta ${attr}="${key}" content="${escape(value)}" />`;

	const tags: string[] = [
		meta('name', 'description', text.description),
		meta('property', 'og:type', 'website'),
		meta('property', 'og:site_name', 'Friendle'),
		meta('property', 'og:title', text.title),
		meta('property', 'og:description', text.description),
		meta('property', 'og:url', url),
		meta('property', 'og:locale', LOCALE[lang]),
		meta('property', 'og:image', image),
		meta('property', 'og:image:type', 'image/png'),
		meta('property', 'og:image:width', '1200'),
		meta('property', 'og:image:height', '630'),
		meta('property', 'og:image:alt', IMAGE_ALT[lang]),
		meta('name', 'twitter:card', 'summary_large_image')
	];

	tags.unshift(`<title>${escape(text.title)}</title>`);
	if (room) {
		// Rooms only live for one game: keep them out of search results, but allow previews.
		tags.push(meta('name', 'robots', 'noindex'));
	} else {
		tags.push(`<link rel="canonical" href="${escape(url)}" />`);
		// Structured data: tells search engines this is a free game that runs in the browser.
		const data: Record<string, unknown> = {
			'@context': 'https://schema.org',
			'@type': 'WebApplication',
			name: 'Friendle',
			url,
			description: text.description,
			applicationCategory: 'GameApplication',
			operatingSystem: 'Any',
			browserRequirements: 'Requires JavaScript',
			inLanguage: ['en', 'de'],
			image,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }
		};
		tags.push(
			`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
		);
	}
	return tags.join('\n\t\t');
}

/** The start page title, so the page and its preview agree. */
export function homeTitle(lang: Language): string {
	return HOME[lang].title;
}
