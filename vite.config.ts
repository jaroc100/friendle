import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type Plugin } from 'vite';
import { createSocketServer } from './server/socket.js';

// Runs the game server inside `vite dev` and `vite preview`, so one command starts everything.
const gameServer: Plugin = {
	name: 'friendle-game-server',
	configureServer(server) {
		if (server.httpServer) createSocketServer(server.httpServer as import('node:http').Server);
	},
	configurePreviewServer(server) {
		if (server.httpServer) createSocketServer(server.httpServer as import('node:http').Server);
	}
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		}),
		gameServer
	]
});
