// Production entry: serves the built SvelteKit app and the Socket.IO game server on one port.
import { createServer } from 'node:http';
import { handler } from '../build/handler.js';
import { createSocketServer } from './socket.js';

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '0.0.0.0';

const server = createServer(handler);
createSocketServer(server);
server.listen(port, host, () => console.log(`Friendle listening on http://${host}:${port}`));
