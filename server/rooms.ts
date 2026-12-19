import { randomBytes } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { ExtendedError, Server, Socket } from 'socket.io';
import {
	AVATAR_STYLES,
	COLORS,
	isAvatarColor,
	isAvatarSeed,
	isAvatarStyle,
	pick,
	randomSeed
} from '#lib/avatars.ts';
import type {
	Avatar,
	ClientToServerEvents,
	Language,
	Mark,
	OwnGuess,
	Phase,
	PlayerStatus,
	PublicPlayer,
	RoomState,
	ServerToClientEvents,
	Settings
} from '#lib/types.ts';
import {
	clientIp,
	createConnectionCounter,
	createLimiter,
	securityLog,
	type ConnectionCounter,
	type Limiter
} from './security.ts';
import { isLanguage, isValidGuess, pickWords, score } from './words.ts';

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents>;
type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

type AckResult = { ok: true; code?: string } | { ok: false; error: string };
type Reply = (res: AckResult) => void;

interface Player {
	/** Public id, shown to everyone in the room. */
	id: string;
	/** Secret id from the player's browser; never sent to anyone else. */
	token: string;
	name: string;
	avatar: Avatar;
	socketId: string | null;
	score: number;
	guesses: OwnGuess[];
	status: PlayerStatus;
	roundPoints: number;
}

interface Room {
	code: string;
	/** Public id of the host. */
	hostId: string;
	settings: Settings;
	phase: Phase;
	round: number;
	words: string[];
	/** Keyed by secret token. */
	players: Map<string, Player>;
	cleanup: ReturnType<typeof setTimeout> | null;
}

interface Membership {
	room: Room;
	player: Player;
}

const MAX_GUESSES: number = 6;
const MAX_PLAYERS: number = 12;
const MAX_ROUNDS: number = 10;
const MAX_ROOMS: number = 5000;
const MAX_CONNECTIONS_PER_IP: number = 20;
const CODE_ALPHABET: string = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they look like 1 and 0
const EMPTY_ROOM_TTL: number = 10 * 60 * 1000;

const rooms: Map<string, Room> = new Map();

// Rate limits. Event limits are per connection, the others per IP.
const eventLimit: Limiter = createLimiter(20, 2_000); // 20 events every 2 s
const createLimit: Limiter = createLimiter(10, 60_000); // 10 rooms a minute
const joinFailLimit: Limiter = createLimiter(15, 60_000); // 15 wrong codes a minute, against code guessing
const connections: ConnectionCounter = createConnectionCounter();

function newCode(): string {
	let code: string;
	do {
		code = Array.from(
			randomBytes(4),
			(b: number): string => CODE_ALPHABET[b % CODE_ALPHABET.length]
		).join('');
	} while (rooms.has(code));
	return code;
}

function newPublicId(): string {
	return randomBytes(9).toString('base64url');
}

// ---- Input validation -------------------------------------------------------

/** Reads one field from an untrusted payload. Anything that isn't a plain object yields undefined. */
function field(data: unknown, key: string): unknown {
	if (typeof data !== 'object' || data === null || Array.isArray(data)) return undefined;
	return (data as Record<string, unknown>)[key];
}

function isToken(v: unknown): v is string {
	return typeof v === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(v);
}

function cleanName(v: unknown): string {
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

/** Accepts only known styles and colors and a plain seed; anything else becomes a random avatar. */
function cleanAvatar(v: unknown): Avatar {
	const style: unknown = field(v, 'style');
	const seed: unknown = field(v, 'seed');
	const color: unknown = field(v, 'color');
	return {
		style: isAvatarStyle(style) ? style : pick(AVATAR_STYLES),
		seed: isAvatarSeed(seed) ? seed : randomSeed(),
		color: isAvatarColor(color) ? color : pick(COLORS)
	};
}

function cleanCode(v: unknown): string {
	return typeof v === 'string' && /^[A-Za-z]{4}$/.test(v) ? v.toUpperCase() : '';
}

function cleanWord(v: unknown): string {
	if (typeof v !== 'string') return '';
	const w: string = v.normalize('NFC').toLowerCase();
	return /^[a-zäöü]{5}$/.test(w) ? w : '';
}

// ---- Room state -------------------------------------------------------------

function toPublic(p: Player): PublicPlayer {
	return {
		id: p.id,
		name: p.name,
		avatar: p.avatar,
		connected: p.socketId !== null,
		score: p.score,
		rows: p.guesses.map((g: OwnGuess): Mark[] => g.marks),
		status: p.status,
		roundPoints: p.roundPoints
	};
}

function snapshot(room: Room, me: Player): RoomState {
	const over: boolean = room.phase === 'roundEnd' || room.phase === 'finished';
	return {
		code: room.code,
		you: me.id,
		hostId: room.hostId,
		settings: room.settings,
		phase: room.phase,
		round: room.round,
		maxGuesses: MAX_GUESSES,
		players: [...room.players.values()].map(toPublic),
		guesses: me.guesses,
		answer: over && room.round > 0 ? room.words[room.round - 1] : null
	};
}

function broadcast(io: GameServer, room: Room): void {
	for (const p of room.players.values()) {
		if (p.socketId) io.to(p.socketId).emit('room:state', snapshot(room, p));
	}
}

function startRound(room: Room): void {
	room.round += 1;
	room.phase = 'playing';
	for (const p of room.players.values()) {
		p.guesses = [];
		p.status = 'playing';
		p.roundPoints = 0;
	}
}

function maybeEndRound(room: Room): void {
	if (room.phase !== 'playing') return;
	const active: Player[] = [...room.players.values()].filter(
		(p: Player): boolean => p.socketId !== null
	);
	if (active.length > 0 && active.every((p: Player): boolean => p.status !== 'playing')) {
		room.phase = room.round >= room.settings.rounds ? 'finished' : 'roundEnd';
	}
}

function findById(room: Room, id: string): Player | undefined {
	for (const p of room.players.values()) if (p.id === id) return p;
	return undefined;
}

function reassignHost(room: Room): void {
	if (findById(room, room.hostId)?.socketId) return;
	const next: Player | undefined = [...room.players.values()].find(
		(p: Player): boolean => p.socketId !== null
	);
	if (next) room.hostId = next.id;
}

function scheduleCleanup(room: Room): void {
	if (room.cleanup) clearTimeout(room.cleanup);
	room.cleanup = null;
	const anyoneHere: boolean = [...room.players.values()].some(
		(p: Player): boolean => p.socketId !== null
	);
	if (!anyoneHere) {
		room.cleanup = setTimeout((): void => {
			rooms.delete(room.code);
		}, EMPTY_ROOM_TTL);
	}
}

function dropDisconnected(room: Room): void {
	for (const [token, p] of room.players) if (!p.socketId) room.players.delete(token);
}

/** Socket.IO passes whatever the client sent as the last argument, so check it is a function. */
function reply(ack: unknown): Reply {
	if (typeof ack !== 'function') return (): void => {};
	const fn: Reply = ack as Reply;
	return (res: AckResult): void => fn(res);
}

// ---- Socket wiring ----------------------------------------------------------

interface ConnectionError {
	req?: IncomingMessage;
	message: string;
}

/** Wires up all room and game events. Used by both the Vite dev server and the production server. */
export function attachGame(io: GameServer): void {
	io.engine.on('connection_error', (err: ConnectionError): void => {
		securityLog('connection_rejected', {
			reason: err.message,
			ip: err.req ? clientIp(err.req) : undefined,
			origin: err.req?.headers.origin
		});
	});

	io.on('connection', (socket: GameSocket): void => {
		const ip: string = clientIp(socket.request);
		if (connections.count(ip) >= MAX_CONNECTIONS_PER_IP) {
			securityLog('too_many_connections', { ip });
			socket.disconnect(true);
			return;
		}
		connections.add(ip);

		let current: Membership | null = null;
		let strikes: number = 0;

		// Every event passes the per-connection rate limit first. Repeat offenders are disconnected.
		socket.use(([event]: unknown[], next: (err?: ExtendedError) => void): void => {
			if (eventLimit.hit(socket.id)) {
				next();
				return;
			}
			strikes += 1;
			securityLog('rate_limited', { ip, socketEvent: String(event), strikes });
			if (strikes >= 5) {
				securityLog('disconnected_for_abuse', { ip });
				socket.disconnect(true);
			}
			next(new Error('Too many requests'));
		});

		function suspicious(event: string, details: Record<string, unknown> = {}): void {
			securityLog(event, { ip, ...details });
		}

		/** Puts this connection into a room. Returns an error message, or null on success. */
		function enter(room: Room, data: unknown): string | null {
			const token: unknown = field(data, 'playerId');
			const name: string = cleanName(field(data, 'name'));
			if (!isToken(token)) {
				suspicious('invalid_player_token');
				return 'Something went wrong. Reload the page.';
			}
			if (!name) return 'Pick a name first.';
			// Switching rooms leaves the old one; re-joining the same room just refreshes the player.
			if (current && (current.room !== room || current.player.token !== token)) leave();

			const existing: Player | undefined = room.players.get(token);
			let player: Player;
			if (!existing) {
				if (room.players.size >= MAX_PLAYERS) return 'This room is full.';
				player = {
					id: newPublicId(),
					token,
					name,
					avatar: cleanAvatar(field(data, 'avatar')),
					socketId: null,
					score: 0,
					guesses: [],
					// People who join mid-round sit it out and play from the next round.
					status: room.phase === 'playing' ? 'failed' : 'playing',
					roundPoints: 0
				};
				room.players.set(token, player);
			} else {
				player = existing;
				// Same player in a second tab: the newest tab wins.
				if (player.socketId && player.socketId !== socket.id) {
					io.sockets.sockets.get(player.socketId)?.disconnect(true);
				}
				player.name = name;
				player.avatar = cleanAvatar(field(data, 'avatar'));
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

		function leave(): void {
			if (!current) return;
			const { room, player }: Membership = current;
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

		/** Returns the room and player if the sender is the host, and logs attempts by anyone else. */
		function asHost(action: string): Membership | null {
			if (!current) return null;
			if (current.room.hostId !== current.player.id) {
				suspicious('host_action_by_non_host', { action, room: current.room.code });
				return null;
			}
			return current;
		}

		socket.on('room:create', (data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			if (!createLimit.hit(ip)) {
				suspicious('room_create_limit');
				done({ ok: false, error: 'Too many rooms created. Wait a minute.' });
				return;
			}
			if (rooms.size >= MAX_ROOMS) {
				suspicious('room_capacity_reached', { rooms: rooms.size });
				done({ ok: false, error: 'The server is full right now. Try again later.' });
				return;
			}
			const language: Language = field(data, 'language') === 'de' ? 'de' : 'en';
			const room: Room = {
				code: newCode(),
				hostId: '',
				settings: { rounds: 3, language },
				phase: 'lobby',
				round: 0,
				words: [],
				players: new Map(),
				cleanup: null
			};
			rooms.set(room.code, room);
			const error: string | null = enter(room, data);
			if (error) {
				rooms.delete(room.code);
				done({ ok: false, error });
				return;
			}
			done({ ok: true, code: room.code });
		});

		socket.on('room:join', (data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			const room: Room | undefined = rooms.get(cleanCode(field(data, 'code')));
			if (!room) {
				if (!joinFailLimit.hit(ip)) {
					suspicious('room_code_guessing');
					done({ ok: false, error: 'Too many attempts. Wait a minute.' });
					return;
				}
				done({ ok: false, error: 'No room with that code.' });
				return;
			}
			const error: string | null = enter(room, data);
			done(error ? { ok: false, error } : { ok: true, code: room.code });
		});

		socket.on('room:leave', (): void => leave());
		socket.on('disconnect', (): void => {
			connections.remove(ip);
			leave();
		});

		socket.on('room:settings', (data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			const ctx: Membership | null = asHost('settings');
			if (!ctx || ctx.room.phase !== 'lobby') {
				done({ ok: false, error: 'Only the host can change settings.' });
				return;
			}
			const { room }: Membership = ctx;
			const rounds: unknown = field(data, 'rounds');
			if (typeof rounds === 'number' && Number.isInteger(rounds)) {
				room.settings.rounds = Math.min(MAX_ROUNDS, Math.max(1, rounds));
			}
			const language: unknown = field(data, 'language');
			if (isLanguage(language)) room.settings.language = language;
			broadcast(io, room);
			done({ ok: true });
		});

		socket.on('game:start', (_data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			const ctx: Membership | null = asHost('start');
			if (!ctx) {
				done({ ok: false, error: 'Only the host can start.' });
				return;
			}
			const { room }: Membership = ctx;
			if (room.phase !== 'lobby' && room.phase !== 'finished') {
				done({ ok: false, error: 'The game is already running.' });
				return;
			}
			room.words = pickWords(room.settings.language, room.settings.rounds);
			room.round = 0;
			dropDisconnected(room);
			for (const p of room.players.values()) p.score = 0;
			startRound(room);
			broadcast(io, room);
			done({ ok: true });
		});

		socket.on('game:next', (_data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			const ctx: Membership | null = asHost('next');
			if (!ctx || ctx.room.phase !== 'roundEnd') {
				done({ ok: false, error: 'Not now.' });
				return;
			}
			startRound(ctx.room);
			broadcast(io, ctx.room);
			done({ ok: true });
		});

		socket.on('game:lobby', (_data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			const ctx: Membership | null = asHost('lobby');
			if (!ctx || ctx.room.phase !== 'finished') {
				done({ ok: false, error: 'Not now.' });
				return;
			}
			const { room }: Membership = ctx;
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

		socket.on('game:guess', (data: unknown, ack?: unknown): void => {
			const done: Reply = reply(ack);
			if (!current) {
				done({ ok: false, error: 'Join a room first.' });
				return;
			}
			const { room, player }: Membership = current;
			if (room.phase !== 'playing' || player.status !== 'playing') {
				done({ ok: false, error: 'You are done for this round.' });
				return;
			}
			const word: string = cleanWord(field(data, 'word'));
			if (!word) {
				done({ ok: false, error: 'Not enough letters' });
				return;
			}
			if (!isValidGuess(room.settings.language, word)) {
				done({ ok: false, error: 'Not in word list' });
				return;
			}

			const answer: string = room.words[room.round - 1];
			const marks: Mark[] = score(word, answer);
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
