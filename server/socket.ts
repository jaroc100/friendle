import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '#lib/types.ts';
import { attachGame, type GameServer } from './rooms.ts';
import { isAllowedOrigin } from './security.ts';

export function createSocketServer(httpServer: HttpServer): GameServer {
	const io: GameServer = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
		path: '/socket.io',
		serveClient: false, // the client is bundled by Vite, no need to serve /socket.io/socket.io.js
		maxHttpBufferSize: 4_096, // game messages are tiny; refuse anything bigger
		connectTimeout: 10_000,
		// Only pages from this site may connect. No CORS headers are sent, so other sites can't read responses.
		allowRequest: (
			req: IncomingMessage,
			callback: (err: string | null | undefined, success: boolean) => void
		): void => {
			const ok: boolean = isAllowedOrigin(req);
			callback(ok ? null : 'Origin not allowed', ok);
		}
	});
	attachGame(io);
	return io;
}
