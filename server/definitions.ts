import type { Language, WordInfo, WordSense } from '#lib/types.ts';

// Definitions and example sentences, fetched on the server so the browser's CSP stays strict
// and the answer is only looked up once per word. Both sources are Wiktionary (CC BY-SA 4.0):
// English through dictionaryapi.dev, German straight from de.wiktionary.org.

const TIMEOUT_MS: number = 5_000;
const MAX_BYTES: number = 600_000;
const MAX_SENSES: number = 3;
const MAX_CACHE: number = 2_000;
const MAX_TEXT: number = 300;
// Wikimedia asks API clients to name themselves and give a way to reach them; the site's own
// address (ORIGIN) serves as that.
const USER_AGENT: string = `Friendle/1.0 (${process.env.ORIGIN ?? 'multiplayer word game'})`;

const cache: Map<string, Promise<WordInfo | null>> = new Map();

/**
 * Looks up a word. Resolves to null when the dictionary has no entry, and rejects when it can't
 * be reached. Failed lookups are not cached, so a later click can try again.
 */
export function define(lang: Language, word: string): Promise<WordInfo | null> {
	const key: string = `${lang}:${word}`;
	const hit: Promise<WordInfo | null> | undefined = cache.get(key);
	if (hit) return hit;
	const lookup: Promise<WordInfo | null> = lang === 'en' ? defineEnglish(word) : defineGerman(word);
	lookup.catch((): void => {
		cache.delete(key);
	});
	if (cache.size >= MAX_CACHE) {
		const oldest: string | undefined = cache.keys().next().value;
		if (oldest !== undefined) cache.delete(oldest);
	}
	cache.set(key, lookup);
	return lookup;
}

async function getText(url: string): Promise<string | null> {
	const res: Response = await fetch(url, {
		headers: { 'User-Agent': USER_AGENT },
		signal: AbortSignal.timeout(TIMEOUT_MS),
		redirect: 'follow'
	});
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Dictionary answered ${res.status}`);
	const text: string = await res.text();
	return text.length > MAX_BYTES ? null : text;
}

function parseJson(text: string | null): unknown {
	if (text === null) return null;
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

function asRecord(v: unknown): Record<string, unknown> | null {
	return typeof v === 'object' && v !== null && !Array.isArray(v)
		? (v as Record<string, unknown>)
		: null;
}

function asArray(v: unknown): unknown[] {
	return Array.isArray(v) ? v : [];
}

/** Keeps dictionary text short and free of control characters. */
function clip(text: string): string {
	const clean: string = text
		.replace(/[\p{Cc}\p{Cf}]/gu, ' ')
		.replace(/\s+/g, ' ')
		.trim();
	return clean.length > MAX_TEXT ? `${clean.slice(0, MAX_TEXT - 1).trimEnd()}…` : clean;
}

// ---- English: dictionaryapi.dev ---------------------------------------------

async function defineEnglish(word: string): Promise<WordInfo | null> {
	const data: unknown = parseJson(
		await getText(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`)
	);
	const senses: WordSense[] = [];
	for (const entry of asArray(data)) {
		for (const meaning of asArray(asRecord(entry)?.meanings)) {
			const m: Record<string, unknown> | null = asRecord(meaning);
			const pos: unknown = m?.partOfSpeech;
			for (const d of asArray(m?.definitions)) {
				const def: Record<string, unknown> | null = asRecord(d);
				if (typeof def?.definition !== 'string' || !def.definition.trim()) continue;
				senses.push({
					partOfSpeech: typeof pos === 'string' ? clip(pos) : null,
					definition: clip(def.definition),
					example: typeof def.example === 'string' && def.example.trim() ? clip(def.example) : null
				});
			}
		}
	}
	return finish(word, senses, `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}`);
}

// ---- German: de.wiktionary.org wikitext -------------------------------------

/**
 * German nouns are capitalized, so try "Kranz" before "kranz". `action=raw` serves the page's
 * wikitext from Wikimedia's cache, which is much lighter on their API limits than `api.php`.
 */
async function defineGerman(word: string): Promise<WordInfo | null> {
	const capitalized: string = word.charAt(0).toUpperCase() + word.slice(1);
	for (const title of [capitalized, word]) {
		const wikitext: string | null = await getText(
			`https://de.wiktionary.org/w/index.php?action=raw&title=${encodeURIComponent(title)}`
		);
		if (wikitext === null) continue;
		const senses: WordSense[] = parseGermanWikitext(wikitext);
		if (senses.length > 0) {
			return finish(word, senses, `https://de.wiktionary.org/wiki/${encodeURIComponent(title)}`);
		}
	}
	return null;
}

const NAME_TYPES: ReadonlySet<string> = new Set([
	'Nachname',
	'Vorname',
	'Eigenname',
	'Toponym',
	'Abkürzung'
]);

/**
 * Reads the first German entry of a de.wiktionary page: the numbered lines under
 * {{Bedeutungen}} and the matching lines under {{Beispiele}}.
 */
export function parseGermanWikitext(wikitext: string): WordSense[] {
	const lines: string[] = wikitext.split('\n');
	const senses: WordSense[] = [];
	let inGerman: boolean = false;
	let pos: string | null = null;
	// Names ("Schön" the surname) are skipped, so the page for "schön" the adjective is used.
	let skipping: boolean = false;
	let section: string = '';
	const meanings: Map<string, string> = new Map();
	const examples: Map<string, string> = new Map();

	for (const line of lines) {
		const language: RegExpMatchArray | null = line.match(/^==[^=].*\{\{Sprache\|([^}]+)\}\}/);
		if (language) {
			if (inGerman && meanings.size > 0) break; // only the German entry
			inGerman = language[1] === 'Deutsch';
			continue;
		}
		if (!inGerman) continue;
		const wordType: RegExpMatchArray | null = line.match(/^===.*\{\{Wortart\|([^|}]+)/);
		if (wordType) {
			// A second part of speech starts a new entry; one is enough.
			if (meanings.size > 0) break;
			pos = wordType[1];
			skipping = NAME_TYPES.has(pos);
			continue;
		}
		if (skipping) continue;
		const heading: RegExpMatchArray | null = line.match(/^\{\{([^}|]+)\}\}\s*$/);
		if (heading) {
			section = heading[1];
			continue;
		}
		// ":[1] text", or "::[1] text" under a grouping line
		const item: RegExpMatchArray | null = line.match(/^:+\[(\d+)[^\]]*\]\s*(.*)$/);
		if (!item) continue;
		const text: string = cleanWikitext(item[2]);
		if (!text) continue;
		if (section === 'Bedeutungen' && !meanings.has(item[1])) meanings.set(item[1], text);
		if (section === 'Beispiele' && !examples.has(item[1])) examples.set(item[1], text);
	}

	for (const [n, definition] of meanings) {
		senses.push({
			partOfSpeech: pos,
			definition: clip(definition),
			example: examples.get(n) ?? null
		});
	}
	return senses;
}

/** Turns a line of wikitext into plain text. */
export function cleanWikitext(text: string): string {
	let out: string = text
		.replace(/<ref[^>]*\/>/g, '')
		.replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<[^>]+>/g, '');
	// Context labels such as {{K|ugs.}} become "(ugs.)"; other templates are dropped.
	out = out.replace(/\{\{K\|([^{}]*)\}\}/g, (_m: string, args: string): string => {
		const labels: string[] = args
			.split('|')
			.filter((a: string): boolean => a !== '' && !a.includes('='));
		return labels.length > 0 ? `(${labels.join(', ')})` : '';
	});
	for (let i: number = 0; i < 5 && /\{\{[^{}]*\}\}/.test(out); i++) {
		out = out.replace(/\{\{[^{}]*\}\}/g, '');
	}
	out = out
		.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
		.replace(/'{2,}/g, '')
		// cross references to other senses, as in "um einen Tisch [1] versammelte Gesellschaft"
		.replace(/\s*\[\d+[a-z]?\]/g, '')
		.replace(/&nbsp;/g, ' ')
		.replace(/\s+([,.;:!?])/g, '$1')
		.replace(/\(\s*\)/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	return out.replace(/^[:;,\s]+/, '');
}

function finish(word: string, senses: WordSense[], sourceUrl: string): WordInfo | null {
	if (senses.length === 0) return null;
	// Prefer senses with an example, since the page offers "use it in a sentence".
	const ordered: WordSense[] = [...senses].sort(
		(a: WordSense, b: WordSense): number => Number(b.example !== null) - Number(a.example !== null)
	);
	const first: WordSense = senses[0];
	const picked: WordSense[] = [first, ...ordered.filter((s: WordSense): boolean => s !== first)];
	return { word, senses: picked.slice(0, MAX_SENSES), sourceUrl };
}
