import { Server } from 'socket.io';
import { attachGame } from './rooms.js';
import { isAllowedOrigin } from './security.js';

/** @param {import('node:http').Server} httpServer */
export function createSocketServer(httpServer) {
	const io = new Server(httpServer, {
		path: '/socket.io',
		serveClient: false, // the client is bundled by Vite, no need to serve /socket.io/socket.io.js
		maxHttpBufferSize: 4_096, // game messages are tiny; refuse anything bigger
		connectTimeout: 10_000,
		// Only pages from this site may connect. No CORS headers are sent, so other sites can't read responses.
		allowRequest: (req, callback) => {
			const ok = isAllowedOrigin(req);
			callback(ok ? null : 'Origin not allowed', ok);
		}
	});
	attachGame(io);
	return io;
}
