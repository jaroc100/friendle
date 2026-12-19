import type { AvatarStyle } from './avatars.ts';

// Shapes shared by the Socket.IO server (server/rooms.ts) and the client.

export type Language = 'en' | 'de';
export type Mark = 'correct' | 'present' | 'absent';
export type Phase = 'lobby' | 'playing' | 'roundEnd' | 'finished';
export type PlayerStatus = 'playing' | 'solved' | 'failed';

export interface Avatar {
	/** DiceBear style, one of AVATAR_STYLES. */
	style: AvatarStyle;
	/** Random seed that, with the style, decides the drawing. */
	seed: string;
	/** Background color, one of COLORS. */
	color: string;
}

export interface Settings {
	rounds: number;
	language: Language;
}

export interface PublicPlayer {
	id: string;
	name: string;
	avatar: Avatar;
	connected: boolean;
	score: number;
	/** Colors only, never letters, so nobody can read another player's guesses. */
	rows: Mark[][];
	status: PlayerStatus;
	/** Points earned in the current or last finished round. */
	roundPoints: number;
	/** How long the player took this round, in ms, once they solved it or ran out of guesses. */
	roundTimeMs: number | null;
	/** Rounds solved in this game. */
	solved: number;
	/** Total time of the solved rounds, in ms, for the average on the leaderboard. */
	solvedTimeMs: number;
	/** Fastest solved round in this game, in ms. */
	bestTimeMs: number | null;
}

export interface OwnGuess {
	word: string;
	marks: Mark[];
}

export interface RoomState {
	code: string;
	/** The current player's public id. */
	you: string;
	hostId: string;
	settings: Settings;
	phase: Phase;
	round: number;
	players: PublicPlayer[];
	/** The current player's own guesses for this round, with letters. */
	guesses: OwnGuess[];
	/** Sent once the round is over, or to a player who has finished their own board. */
	answer: string | null;
	maxGuesses: number;
	/** Time since the round started, in ms, when this state was sent. Drives the stopwatch. */
	elapsedMs: number;
}

/** One meaning of a word, from a dictionary. Plain text, never HTML. */
export interface WordSense {
	partOfSpeech: string | null;
	definition: string;
	example: string | null;
}

export interface WordInfo {
	word: string;
	senses: WordSense[];
	/** Page the text comes from, for attribution (Wiktionary, CC BY-SA). */
	sourceUrl: string;
}

/** Why a request failed. The client turns each code into a message in the page's language. */
export type ErrorCode =
	| 'reload'
	| 'noName'
	| 'roomFull'
	| 'tooManyRooms'
	| 'serverFull'
	| 'tooManyAttempts'
	| 'noRoom'
	| 'hostOnly'
	| 'alreadyRunning'
	| 'notNow'
	| 'joinFirst'
	| 'roundDone'
	| 'tooShort'
	| 'notInList'
	| 'lookupFailed'
	| 'timeout';

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: ErrorCode };

/** Acknowledgement callback the client passes with each request. */
export type AckFn<T = object> = (res: Ack<T>) => void;

/**
 * Events the browser sends. Payloads are typed `unknown` on purpose: they come from the
 * network and the server validates every field before using it.
 */
export interface ClientToServerEvents {
	'room:create': (data: unknown, ack?: AckFn<{ code: string }>) => void;
	'room:join': (data: unknown, ack?: AckFn<{ code: string }>) => void;
	'room:leave': () => void;
	'room:settings': (data: unknown, ack?: AckFn) => void;
	'game:start': (data: unknown, ack?: AckFn) => void;
	'game:next': (data: unknown, ack?: AckFn) => void;
	'game:lobby': (data: unknown, ack?: AckFn) => void;
	'game:guess': (data: unknown, ack?: AckFn) => void;
	'word:define': (data: unknown, ack?: AckFn<{ info: WordInfo | null }>) => void;
}

/** Events the server sends. */
export interface ServerToClientEvents {
	'room:state': (state: RoomState) => void;
}
