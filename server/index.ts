// Production entry: serves the built SvelteKit app and the Socket.IO game server on one port.
import {
	createServer,
	type IncomingMessage,
	type RequestListener,
	type Server,
	type ServerResponse
} from 'node:http';
import { clientIp, createLimiter, securityLog, type Limiter } from './security.ts';
import { createSocketServer } from './socket.ts';

interface BuiltHandler {
	handler: RequestListener;
}

// Loaded through a variable so the type checker does not follow it into the generated build output.
const handlerPath: string = '../build/handler.js';
const { handler }: BuiltHandler = (await import(handlerPath)) as BuiltHandler;

const port: number = Number(process.env.PORT ?? 3000);
const host: string = process.env.HOST ?? '0.0.0.0';

// Page and asset requests per IP. Socket.IO traffic has its own limits in rooms.ts.
const httpLimit: Limiter = createLimiter(300, 60_000);

const server: Server = createServer((req: IncomingMessage, res: ServerResponse): void => {
	if (req.url?.startsWith('/socket.io/')) return; // handled by Socket.IO
	const ip: string = clientIp(req);
	if (!httpLimit.hit(ip)) {
		securityLog('http_rate_limited', { ip, path: req.url?.slice(0, 200) });
		res.writeHead(429, { 'Content-Type': 'text/plain', 'Retry-After': '60' });
		res.end('Too many requests');
		return;
	}
	handler(req, res);
});
server.headersTimeout = 15_000;
server.requestTimeout = 30_000;

createSocketServer(server);
server.listen(port, host, (): void => {
	console.log(`Friendle listening on http://${host}:${port}`);
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
	process.on(signal, (): void => {
		server.close((): never => process.exit(0));
	});
}
