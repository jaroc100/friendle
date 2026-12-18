import { isLanguage, isValidGuess, pickWords, score } from './words.js';

/** @typedef {import('../src/lib/types').RoomState} RoomState */
/** @typedef {import('../src/lib/types').Settings} Settings */
/** @typedef {import('../src/lib/types').Avatar} Avatar */
/** @typedef {import('../src/lib/types').Mark} Mark */
/** @typedef {import('../src/lib/types').Phase} Phase */
/** @typedef {import('../src/lib/types').PlayerStatus} PlayerStatus */
/** @typedef {import('socket.io').Server} Server */
/** @typedef {import('socket.io').Socket} Socket */

/**
 * @typedef {object} Player
 * @property {string} id
 * @property {string} name
 * @property {Avatar} avatar
 * @property {string | null} socketId
 * @property {number} score
 * @property {{ word: string, marks: Mark[] }[]} guesses
 * @property {PlayerStatus} status
 * @property {number} roundPoints
 * @property {number} finishedAt
 */

/**
 * @typedef {object} Room
 * @property {string} code
 * @property {string} hostId
 * @property {Settings} settings
 * @property {Phase} phase
 * @property {number} round
 * @property {string[]} words
 * @property {Map<string, Player>} players
 * @property {ReturnType<typeof setTimeout> | null} cleanup
 */

const MAX_GUESSES = 6;
const MAX_PLAYERS = 12;
const MAX_ROUNDS = 10;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they look like 1 and 0
const EMPTY_ROOM_TTL = 10 * 60 * 1000;

/** @type {Map<string, Room>} */
const rooms = new Map();

function newCode() {
	let code;
	do {
		code = Array.from(
			{ length: 4 },
			() => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
		).join('');
	} while (rooms.has(code));
	return code;
}

/** @param {unknown} v */
function cleanName(v) {
	return String(v ?? '')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, 20);
}

/** @param {any} v @returns {Avatar} */
function cleanAvatar(v) {
	const emoji = typeof v?.emoji === 'string' ? [...v.emoji].slice(0, 4).join('') : '🙂';
	const color = /^#[0-9a-f]{6}$/i.test(v?.color) ? v.color : '#7c5cff';
	return { emoji, color };
}

/** @param {Room} room @param {string} playerId @returns {RoomState} */
function snapshot(room, playerId) {
	const me = room.players.get(playerId);
	const over = room.phase === 'roundEnd' || room.phase === 'finished';
	return {
		code: room.code,
		hostId: room.hostId,
		settings: room.settings,
		phase: room.phase,
		round: room.round,
		maxGuesses: MAX_GUESSES,
		players: [...room.players.values()].map((p) => ({
			id: p.id,
			name: p.name,
			avatar: p.avatar,
			connected: p.socketId !== null,
			score: p.score,
			rows: p.guesses.map((g) => g.marks),
			status: p.status,
			roundPoints: p.roundPoints
		})),
		guesses: me?.guesses ?? [],
		answer: over && room.round > 0 ? room.words[room.round - 1] : null
	};
}

/** @param {Server} io @param {Room} room */
function broadcast(io, room) {
	for (const p of room.players.values()) {
		if (p.socketId) io.to(p.socketId).emit('room:state', snapshot(room, p.id));
	}
}

/** @param {Room} room */
function startRound(room) {
	room.round += 1;
	room.phase = 'playing';
	for (const p of room.players.values()) {
		p.guesses = [];
		p.status = 'playing';
		p.roundPoints = 0;
		p.finishedAt = 0;
	}
}

/** @param {Room} room */
function maybeEndRound(room) {
	if (room.phase !== 'playing') return;
	const active = [...room.players.values()].filter((p) => p.socketId !== null);
	if (active.length && active.every((p) => p.status !== 'playing')) {
		room.phase = room.round >= room.settings.rounds ? 'finished' : 'roundEnd';
	}
}

/** @param {Room} room */
function reassignHost(room) {
	const host = room.players.get(room.hostId);
	if (host?.socketId) return;
	const next = [...room.players.values()].find((p) => p.socketId);
	if (next) room.hostId = next.id;
}

/** @param {Room} room */
function scheduleCleanup(room) {
	if (room.cleanup) clearTimeout(room.cleanup);
	room.cleanup = null;
	const anyoneHere = [...room.players.values()].some((p) => p.socketId);
	if (!anyoneHere) room.cleanup = setTimeout(() => rooms.delete(room.code), EMPTY_ROOM_TTL);
}

/**
 * Wires up all room and game events. Used by both the Vite dev server and the production server.
 * @param {Server} io
 */
export function attachGame(io) {
	io.on('connection', (socket) => {
		/** @type {{ room: Room, player: Player } | null} */
		let current = null;

		/** @param {Room} room @param {any} data */
		function enter(room, data) {
			const id = String(data?.playerId ?? '').slice(0, 64);
			const name = cleanName(data?.name);
			if (!id || !name) return 'Pick a name first.';
			// Switching rooms leaves the old one; re-joining the same room just refreshes the player.
			if (current && (current.room !== room || current.player.id !== id)) leave();
			let player = room.players.get(id);
			if (!player) {
				if (room.players.size >= MAX_PLAYERS) return 'This room is full.';
				player = {
					id,
					name,
					avatar: cleanAvatar(data?.avatar),
					socketId: null,
					score: 0,
					guesses: [],
					// People who join mid-round sit it out and play from the next round.
					status: room.phase === 'playing' ? 'failed' : 'playing',
					roundPoints: 0,
					finishedAt: 0
				};
				room.players.set(id, player);
			} else {
				player.name = name;
				player.avatar = cleanAvatar(data?.avatar);
			}
			player.socketId = socket.id;
			socket.join(room.code);
			current = { room, player };
			reassignHost(room);
			scheduleCleanup(room);
			broadcast(io, room);
			return null;
		}

		function leave() {
			if (!current) return;
			const { room, player } = current;
			current = null;
			socket.leave(room.code);
			if (player.socketId === socket.id) player.socketId = null;
			// Players who never got past the lobby simply disappear from it.
			if (room.phase === 'lobby') room.players.delete(player.id);
			reassignHost(room);
			maybeEndRound(room);
			scheduleCleanup(room);
			if (room.players.size === 0) rooms.delete(room.code);
			else broadcast(io, room);
		}

		socket.on('room:create', (data, ack) => {
			const code = newCode();
			/** @type {Room} */
			const room = {
				code,
				hostId: String(data?.playerId ?? ''),
				settings: { rounds: 3, language: data?.language === 'de' ? 'de' : 'en' },
				phase: 'lobby',
				round: 0,
				words: [],
				players: new Map(),
				cleanup: null
			};
			rooms.set(code, room);
			const error = enter(room, data);
			if (error) {
				rooms.delete(code);
				return ack?.({ ok: false, error });
			}
			ack?.({ ok: true, code });
		});

		socket.on('room:join', (data, ack) => {
			const room = rooms.get(String(data?.code ?? '').toUpperCase());
			if (!room) return ack?.({ ok: false, error: 'No room with that code.' });
			const error = enter(room, data);
			ack?.(error ? { ok: false, error } : { ok: true, code: room.code });
		});

		socket.on('room:leave', () => leave());
		socket.on('disconnect', () => leave());

		socket.on('room:settings', (data, ack) => {
			if (!current) return;
			const { room, player } = current;
			if (room.hostId !== player.id || room.phase !== 'lobby') {
				return ack?.({ ok: false, error: 'Only the host can change settings.' });
			}
			const rounds = Math.round(Number(data?.rounds));
			if (Number.isFinite(rounds)) room.settings.rounds = Math.min(MAX_ROUNDS, Math.max(1, rounds));
			if (isLanguage(data?.language)) room.settings.language = data.language;
			broadcast(io, room);
			ack?.({ ok: true });
		});

		socket.on('game:start', (_data, ack) => {
			if (!current) return;
			const { room, player } = current;
			if (room.hostId !== player.id) return ack?.({ ok: false, error: 'Only the host can start.' });
			if (room.phase !== 'lobby' && room.phase !== 'finished') {
				return ack?.({ ok: false, error: 'The game is already running.' });
			}
			room.words = pickWords(room.settings.language, room.settings.rounds);
			room.round = 0;
			for (const p of room.players.values()) p.score = 0;
			// Drop players who left before this game.
			for (const [id, p] of room.players) if (!p.socketId) room.players.delete(id);
			startRound(room);
			broadcast(io, room);
			ack?.({ ok: true });
		});

		socket.on('game:next', (_data, ack) => {
			if (!current) return;
			const { room, player } = current;
			if (room.hostId !== player.id || room.phase !== 'roundEnd')
				return ack?.({ ok: false, error: 'Not now.' });
			startRound(room);
			broadcast(io, room);
			ack?.({ ok: true });
		});

		socket.on('game:lobby', (_data, ack) => {
			if (!current) return;
			const { room, player } = current;
			if (room.hostId !== player.id || room.phase !== 'finished')
				return ack?.({ ok: false, error: 'Not now.' });
			room.phase = 'lobby';
			room.round = 0;
			for (const [id, p] of room.players) {
				if (!p.socketId) room.players.delete(id);
				p.score = 0;
				p.guesses = [];
				p.status = 'playing';
				p.roundPoints = 0;
			}
			broadcast(io, room);
			ack?.({ ok: true });
		});

		socket.on('game:guess', (data, ack) => {
			if (!current) return;
			const { room, player } = current;
			if (room.phase !== 'playing' || player.status !== 'playing') {
				return ack?.({ ok: false, error: 'You are done for this round.' });
			}
			const word = String(data?.word ?? '').toLowerCase();
			if ([...word].length !== 5) return ack?.({ ok: false, error: 'Not enough letters' });
			if (!isValidGuess(room.settings.language, word))
				return ack?.({ ok: false, error: 'Not in word list' });

			const answer = room.words[room.round - 1];
			const marks = score(word, answer);
			player.guesses.push({ word, marks });
			if (word === answer) {
				player.status = 'solved';
				player.roundPoints = MAX_GUESSES + 1 - player.guesses.length;
				player.score += player.roundPoints;
				player.finishedAt = Date.now();
			} else if (player.guesses.length >= MAX_GUESSES) {
				player.status = 'failed';
				player.finishedAt = Date.now();
			}
			maybeEndRound(room);
			broadcast(io, room);
			ack?.({ ok: true });
		});
	});
}
