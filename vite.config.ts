import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import type { Server as HttpServer } from 'node:http';
import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import { createSocketServer } from './server/socket.ts';

// Runs the game server inside `vite dev` and `vite preview`, so one command starts everything.
const gameServer: Plugin = {
	name: 'friendle-game-server',
	configureServer(server: ViteDevServer): void {
		if (server.httpServer) createSocketServer(server.httpServer as HttpServer);
	},
	configurePreviewServer(server: PreviewServer): void {
		if (server.httpServer) createSocketServer(server.httpServer as HttpServer);
	}
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }: { filename: string }): true | undefined =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// Content Security Policy. SvelteKit adds hashes or nonces for its own inline scripts,
			// so no other script can run, even if markup were ever injected.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// Svelte sets CSS variables through style attributes, which need 'unsafe-inline'.
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:'],
					'font-src': ['self'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		}),
		gameServer
	]
});
