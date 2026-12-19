import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, ServerToClientEvents } from './types.ts';

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Client events that expect an acknowledgement. */
type RequestEvent = Exclude<keyof ClientToServerEvents, 'room:leave'>;

let socket: GameSocket | null = null;

/** One shared connection per tab, created on first use in the browser. */
export function getSocket(): GameSocket {
	socket ??= io({ path: '/socket.io', transports: ['websocket', 'polling'] });
	return socket;
}

/** Emits an event and resolves with the server's acknowledgement. */
export async function request<T extends object = object>(
	event: RequestEvent,
	data?: unknown
): Promise<Ack<T>> {
	try {
		const res: Ack<object> = await getSocket().timeout(8000).emitWithAck(event, data);
		// Each event's acknowledgement shape is fixed by the server; T names the extra fields.
		return res as Ack<T>;
	} catch {
		return { ok: false, error: 'The server did not answer. Try again.' };
	}
}
