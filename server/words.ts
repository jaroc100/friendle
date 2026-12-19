import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Language, Mark } from '#lib/types.ts';

interface WordList {
	answers: string[];
	guesses: Set<string>;
}

const dir: string = fileURLToPath(new URL('./words/', import.meta.url));

function load(file: string): string[] {
	return readFileSync(dir + file, 'utf8')
		.split('\n')
		.map((w: string): string => w.trim().toLowerCase())
		.filter((w: string): boolean => w.length === 5);
}

const lists: Record<Language, WordList> = {
	en: { answers: load('en-answers.txt'), guesses: new Set<string>(load('en-guesses.txt')) },
	de: { answers: load('de-answers.txt'), guesses: new Set<string>(load('de-guesses.txt')) }
};
for (const list of Object.values(lists))
	for (const answer of list.answers) list.guesses.add(answer);

export function isLanguage(value: unknown): value is Language {
	return value === 'en' || value === 'de';
}

/** Picks `count` different answers at random. */
export function pickWords(lang: Language, count: number): string[] {
	const pool: string[] = [...lists[lang].answers];
	const out: string[] = [];
	for (let i: number = 0; i < count && pool.length > 0; i++) {
		const j: number = Math.floor(Math.random() * pool.length);
		out.push(pool.splice(j, 1)[0]);
	}
	return out;
}

export function isValidGuess(lang: Language, word: string): boolean {
	return lists[lang].guesses.has(word);
}

/**
 * Wordle-style scoring that handles repeated letters: exact matches first,
 * then remaining letters are marked present only as many times as they are left over.
 */
export function score(guess: string, answer: string): Mark[] {
	const g: string[] = [...guess];
	const a: string[] = [...answer];
	const marks: Mark[] = g.map((): Mark => 'absent');
	const left: Record<string, number> = {};
	g.forEach((ch: string, i: number): void => {
		if (ch === a[i]) marks[i] = 'correct';
		else left[a[i]] = (left[a[i]] ?? 0) + 1;
	});
	g.forEach((ch: string, i: number): void => {
		if (marks[i] !== 'correct' && (left[ch] ?? 0) > 0) {
			marks[i] = 'present';
			left[ch] -= 1;
		}
	});
	return marks;
}
