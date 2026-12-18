// Production entry: serves the built SvelteKit app and the Socket.IO game server on one port.
import { createServer } from 'node:http';
import { handler } from '../build/handler.js';
import { clientIp, createLimiter, securityLog } from './security.js';
import { createSocketServer } from './socket.js';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

// Page and asset requests per IP. Socket.IO traffic has its own limits in rooms.js.
const httpLimit = createLimiter(300, 60_000);

const server = createServer((req, res) => {
	if (req.url?.startsWith('/socket.io/')) return; // handled by Socket.IO
	const ip = clientIp(req);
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
server.listen(port, host, () => console.log(`Friendle listening on http://${host}:${port}`));

for (const signal of ['SIGTERM', 'SIGINT']) {
	process.on(signal, () => server.close(() => process.exit(0)));
}
