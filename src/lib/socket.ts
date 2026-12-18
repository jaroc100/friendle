import { io, type Socket } from 'socket.io-client';
import type { Ack } from './types';

let socket: Socket | null = null;

/** One shared connection per tab, created on first use in the browser. */
export function getSocket(): Socket {
	socket ??= io({ path: '/socket.io', transports: ['websocket', 'polling'] });
	return socket;
}

/** Emits an event and resolves with the server's acknowledgement. */
export function request<T = object>(event: string, data?: unknown): Promise<Ack<T>> {
	return new Promise((resolve) => {
		getSocket()
			.timeout(8000)
			.emit(event, data, (err: Error | null, res: Ack<T>) =>
				resolve(err ? { ok: false, error: 'The server did not answer. Try again.' } : res)
			);
	});
}
