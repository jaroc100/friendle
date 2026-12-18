// Shapes shared by the Socket.IO server (server/rooms.js) and the client.

export type Language = 'en' | 'de';
export type Mark = 'correct' | 'present' | 'absent';
export type Phase = 'lobby' | 'playing' | 'roundEnd' | 'finished';
export type PlayerStatus = 'playing' | 'solved' | 'failed';

export interface Avatar {
	emoji: string;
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
	/** Only sent once a round is over. */
	answer: string | null;
	maxGuesses: number;
}

export type Ack<T = object> = ({ ok: true } & T) | { ok: false; error: string };
