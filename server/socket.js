import { Server } from 'socket.io';
import { attachGame } from './rooms.js';

/** @param {import('node:http').Server} httpServer */
export function createSocketServer(httpServer) {
	const io = new Server(httpServer, { path: '/socket.io' });
	attachGame(io);
	return io;
}
