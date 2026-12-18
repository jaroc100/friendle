import { randomBytes } from 'node:crypto';
import { COLORS, EMOJIS } from '../src/lib/avatars.js';
import { clientIp, createConnectionCounter, createLimiter, securityLog } from './security.js';
import { isLanguage, isValidGuess, pickWords, score } from './words.js';

/** @typedef {import('../src/lib/types').RoomState} RoomState */
/** @typedef {import('../src/lib/types').Settings} Settings */
/** @typedef {import('../src/lib/types').Avatar} Avatar */
/** @typedef {import('../src/lib/types').Mark} Mark */
/** @typedef {import('../src/lib/types').Phase} Phase */
/** @typedef {import('../src/lib/types').PlayerStatus} PlayerStatus */
/** @typedef {import('socket.io').Server} Server */

/**
 * @typedef {object} Player
 * @property {string} id         Public id, shown to everyone in the room.
 * @property {string} token      Secret id from the player's browser; never sent to anyone else.
 * @property {string} name
 * @property {Avatar} avatar
 * @property {string | null} socketId
 * @property {number} score
 * @property {{ word: string, marks: Mark[] }[]} guesses
 * @property {PlayerStatus} status
 * @property {number} roundPoints
 */

/**
 * @typedef {object} Room
 * @property {string} code
 * @property {string} hostId    Public id of the host.
 * @property {Settings} settings
 * @property {Phase} phase
 * @property {number} round
 * @property {string[]} words
 * @property {Map<string, Player>} players   Keyed by secret token.
 * @property {ReturnType<typeof setTimeout> | null} cleanup
 */

const MAX_GUESSES = 6;
const MAX_PLAYERS = 12;
const MAX_ROUNDS = 10;
const MAX_ROOMS = 5000;
const MAX_CONNECTIONS_PER_IP = 20;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they look like 1 and 0
const EMPTY_ROOM_TTL = 10 * 60 * 1000;

/** @type {Map<string, Room>} */
const rooms = new Map();

// Rate limits. Event limits are per connection, the others per IP.
const eventLimit = createLimiter(20, 2_000); // 20 events every 2 s
const createLimit = createLimiter(10, 60_000); // 10 rooms a minute
const joinFailLimit = createLimiter(15, 60_000); // 15 wrong codes a minute, against code guessing
const connections = createConnectionCounter();

function newCode() {
	let code;
	do {
		code = Array.from(randomBytes(4), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
	} while (rooms.has(code));
	return code;
}

const newPublicId = () => randomBytes(9).toString('base64url');

// ---- Input validation -------------------------------------------------------

/** @param {unknown} v */
const isToken = (v) => typeof v === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(v);

/** @param {unknown} v */
function cleanName(v) {
	if (typeof v !== 'string') return '';
	return (
		v
			.normalize('NFC')
			// control characters, zero-width and bidi override characters
			.replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, '')
			.replace(/\s+/g, ' ')
			.trim()
			.slice(0, 20)
	);
}

/** @param {any} v @returns {Avatar} */
function cleanAvatar(v) {
	return {
		emoji: EMOJIS.includes(v?.emoji) ? v.emoji : EMOJIS[0],
		color: COLORS.includes(v?.color) ? v.color : COLORS[0]
	};
}

/** @param {unknown} v */
const cleanCode = (v) => (typeof v === 'string' && /^[A-Za-z]{4}$/.test(v) ? v.toUpperCase() : '');

/** @param {unknown} v */
function cleanWord(v) {
	if (typeof v !== 'string') return '';
	const w = v.normalize('NFC').toLowerCase();
	return /^[a-zäöü]{5}$/.test(w) ? w : '';
}

// ---- Room state -------------------------------------------------------------

/** @param {Room} room @param {Player} me @returns {RoomState} */
function snapshot(room, me) {
	const over = room.phase === 'roundEnd' || room.phase === 'finished';
	return {
		code: room.code,
		you: me.id,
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
		guesses: me.guesses,
		answer: over && room.round > 0 ? room.words[room.round - 1] : null
	};
}

/** @param {Server} io @param {Room} room */
function broadcast(io, room) {
	for (const p of room.players.values()) {
		if (p.socketId) io.to(p.socketId).emit('room:state', snapshot(room, p));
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

/** @param {Room} room @param {string} id */
function findById(room, id) {
	for (const p of room.players.values()) if (p.id === id) return p;
	return undefined;
}

/** @param {Room} room */
function reassignHost(room) {
	if (findById(room, room.hostId)?.socketId) return;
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

/** @param {Room} room */
function dropDisconnected(room) {
	for (const [token, p] of room.players) if (!p.socketId) room.players.delete(token);
}

// ---- Socket wiring ----------------------------------------------------------

/**
 * Wires up all room and game events. Used by both the Vite dev server and the production server.
 * @param {Server} io
 */
export function attachGame(io) {
	io.engine.on('connection_error', (/** @type {any} */ err) => {
		securityLog('connection_rejected', {
			reason: err.message,
			ip: err.req ? clientIp(err.req) : undefined,
			origin: err.req?.headers?.origin
		});
	});

	io.on('connection', (socket) => {
		const ip = clientIp(socket.request);
		if (connections.count(ip) >= MAX_CONNECTIONS_PER_IP) {
			securityLog('too_many_connections', { ip });
			socket.disconnect(true);
			return;
		}
		connections.add(ip);

		/** @type {{ room: Room, player: Player } | null} */
		let current = null;
		let strikes = 0;

		// Every event passes the per-connection rate limit first. Repeat offenders are disconnected.
		socket.use(([event], next) => {
			if (eventLimit.hit(socket.id)) return next();
			strikes += 1;
			securityLog('rate_limited', { ip, socketEvent: event, strikes });
			if (strikes >= 5) {
				securityLog('disconnected_for_abuse', { ip });
				socket.disconnect(true);
			}
			next(new Error('Too many requests'));
		});

		/** @param {unknown} ack @returns {(res: object) => void} */
		const reply = (ack) => (typeof ack === 'function' ? /** @type {any} */ (ack) : () => {});

		/** @param {string} event @param {Record<string, unknown>} [details] */
		const suspicious = (event, details = {}) => securityLog(event, { ip, ...details });

		/** @param {Room} room @param {any} data @returns {string | null} */
		function enter(room, data) {
			const token = data?.playerId;
			const name = cleanName(data?.name);
			if (!isToken(token)) {
				suspicious('invalid_player_token');
				return 'Something went wrong. Reload the page.';
			}
			if (!name) return 'Pick a name first.';
			// Switching rooms leaves the old one; re-joining the same room just refreshes the player.
			if (current && (current.room !== room || current.player.token !== token)) leave();
			let player = room.players.get(token);
			if (!player) {
				if (room.players.size >= MAX_PLAYERS) return 'This room is full.';
				player = {
					id: newPublicId(),
					token,
					name,
					avatar: cleanAvatar(data?.avatar),
					socketId: null,
					score: 0,
					guesses: [],
					// People who join mid-round sit it out and play from the next round.
					status: room.phase === 'playing' ? 'failed' : 'playing',
					roundPoints: 0
				};
				room.players.set(token, player);
			} else {
				// Same player in a second tab: the newest tab wins.
				if (player.socketId && player.socketId !== socket.id) {
					io.sockets.sockets.get(player.socketId)?.disconnect(true);
				}
				player.name = name;
				player.avatar = cleanAvatar(data?.avatar);
			}
			player.socketId = socket.id;
			socket.join(room.code);
			current = { room, player };
			if (!room.hostId) room.hostId = player.id;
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
			if (room.phase === 'lobby' && !player.socketId) room.players.delete(player.token);
			reassignHost(room);
			maybeEndRound(room);
			scheduleCleanup(room);
			if (room.players.size === 0) rooms.delete(room.code);
			else broadcast(io, room);
		}

		/**
		 * Returns the room and player if the sender is the host, and logs attempts by anyone else.
		 * @param {string} action
		 */
		function asHost(action) {
			if (!current) return null;
			if (current.room.hostId !== current.player.id) {
				suspicious('host_action_by_non_host', { action, room: current.room.code });
				return null;
			}
			return current;
		}

		socket.on('room:create', (data, ack) => {
			const done = reply(ack);
			if (!createLimit.hit(ip)) {
				suspicious('room_create_limit');
				return done({ ok: false, error: 'Too many rooms created. Wait a minute.' });
			}
			if (rooms.size >= MAX_ROOMS) {
				suspicious('room_capacity_reached', { rooms: rooms.size });
				return done({ ok: false, error: 'The server is full right now. Try again later.' });
			}
			/** @type {Room} */
			const room = {
				code: newCode(),
				hostId: '',
				settings: { rounds: 3, language: data?.language === 'de' ? 'de' : 'en' },
				phase: 'lobby',
				round: 0,
				words: [],
				players: new Map(),
				cleanup: null
			};
			rooms.set(room.code, room);
			const error = enter(room, data);
			if (error) {
				rooms.delete(room.code);
				return done({ ok: false, error });
			}
			done({ ok: true, code: room.code });
		});

		socket.on('room:join', (data, ack) => {
			const done = reply(ack);
			const room = rooms.get(cleanCode(data?.code));
			if (!room) {
				if (!joinFailLimit.hit(ip)) {
					suspicious('room_code_guessing');
					return done({ ok: false, error: 'Too many attempts. Wait a minute.' });
				}
				return done({ ok: false, error: 'No room with that code.' });
			}
			const error = enter(room, data);
			done(error ? { ok: false, error } : { ok: true, code: room.code });
		});

		socket.on('room:leave', () => leave());
		socket.on('disconnect', () => {
			connections.remove(ip);
			leave();
		});

		socket.on('room:settings', (data, ack) => {
			const done = reply(ack);
			const ctx = asHost('settings');
			if (!ctx || ctx.room.phase !== 'lobby') {
				return done({ ok: false, error: 'Only the host can change settings.' });
			}
			const { room } = ctx;
			if (Number.isInteger(data?.rounds)) {
				room.settings.rounds = Math.min(MAX_ROUNDS, Math.max(1, data.rounds));
			}
			if (isLanguage(data?.language)) room.settings.language = data.language;
			broadcast(io, room);
			done({ ok: true });
		});

		socket.on('game:start', (_data, ack) => {
			const done = reply(ack);
			const ctx = asHost('start');
			if (!ctx) return done({ ok: false, error: 'Only the host can start.' });
			const { room } = ctx;
			if (room.phase !== 'lobby' && room.phase !== 'finished') {
				return done({ ok: false, error: 'The game is already running.' });
			}
			room.words = pickWords(room.settings.language, room.settings.rounds);
			room.round = 0;
			dropDisconnected(room);
			for (const p of room.players.values()) p.score = 0;
			startRound(room);
			broadcast(io, room);
			done({ ok: true });
		});

		socket.on('game:next', (_data, ack) => {
			const done = reply(ack);
			const ctx = asHost('next');
			if (!ctx || ctx.room.phase !== 'roundEnd') return done({ ok: false, error: 'Not now.' });
			startRound(ctx.room);
			broadcast(io, ctx.room);
			done({ ok: true });
		});

		socket.on('game:lobby', (_data, ack) => {
			const done = reply(ack);
			const ctx = asHost('lobby');
			if (!ctx || ctx.room.phase !== 'finished') return done({ ok: false, error: 'Not now.' });
			const { room } = ctx;
			room.phase = 'lobby';
			room.round = 0;
			dropDisconnected(room);
			for (const p of room.players.values()) {
				p.score = 0;
				p.guesses = [];
				p.status = 'playing';
				p.roundPoints = 0;
			}
			broadcast(io, room);
			done({ ok: true });
		});

		socket.on('game:guess', (data, ack) => {
			const done = reply(ack);
			if (!current) return done({ ok: false, error: 'Join a room first.' });
			const { room, player } = current;
			if (room.phase !== 'playing' || player.status !== 'playing') {
				return done({ ok: false, error: 'You are done for this round.' });
			}
			const word = cleanWord(data?.word);
			if (!word) return done({ ok: false, error: 'Not enough letters' });
			if (!isValidGuess(room.settings.language, word)) {
				return done({ ok: false, error: 'Not in word list' });
			}

			const answer = room.words[room.round - 1];
			const marks = score(word, answer);
			player.guesses.push({ word, marks });
			if (word === answer) {
				player.status = 'solved';
				player.roundPoints = MAX_GUESSES + 1 - player.guesses.length;
				player.score += player.roundPoints;
			} else if (player.guesses.length >= MAX_GUESSES) {
				player.status = 'failed';
			}
			maybeEndRound(room);
			broadcast(io, room);
			done({ ok: true });
		});
	});
}
