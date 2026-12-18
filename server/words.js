import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @typedef {'en' | 'de'} Language */
/** @typedef {'correct' | 'present' | 'absent'} Mark */

const dir = fileURLToPath(new URL('./words/', import.meta.url));

/** @param {string} file */
const load = (file) =>
	readFileSync(dir + file, 'utf8')
		.split('\n')
		.map((w) => w.trim().toLowerCase())
		.filter((w) => w.length === 5);

/** @type {Record<Language, { answers: string[]; guesses: Set<string> }>} */
const lists = {
	en: { answers: load('en-answers.txt'), guesses: new Set(load('en-guesses.txt')) },
	de: { answers: load('de-answers.txt'), guesses: new Set(load('de-guesses.txt')) }
};
for (const l of Object.values(lists)) for (const a of l.answers) l.guesses.add(a);

/** @param {string} lang */
export const isLanguage = (lang) => lang === 'en' || lang === 'de';

/**
 * Picks `count` different answers at random.
 * @param {Language} lang
 * @param {number} count
 */
export function pickWords(lang, count) {
	const pool = [...lists[lang].answers];
	const out = [];
	for (let i = 0; i < count && pool.length; i++) {
		const j = Math.floor(Math.random() * pool.length);
		out.push(pool.splice(j, 1)[0]);
	}
	return out;
}

/** @param {Language} lang @param {string} word */
export const isValidGuess = (lang, word) => lists[lang].guesses.has(word);

/**
 * Wordle-style scoring that handles repeated letters: exact matches first,
 * then remaining letters are marked present only as many times as they are left over.
 * @param {string} guess
 * @param {string} answer
 * @returns {Mark[]}
 */
export function score(guess, answer) {
	const g = [...guess];
	const a = [...answer];
	/** @type {Mark[]} */
	const marks = Array(g.length).fill('absent');
	/** @type {Record<string, number>} */
	const left = {};
	g.forEach((ch, i) => {
		if (ch === a[i]) marks[i] = 'correct';
		else left[a[i]] = (left[a[i]] ?? 0) + 1;
	});
	g.forEach((ch, i) => {
		if (marks[i] !== 'correct' && left[ch] > 0) {
			marks[i] = 'present';
			left[ch]--;
		}
	});
	return marks;
}
