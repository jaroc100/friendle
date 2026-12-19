// Request guards for the Socket.IO server: origin check, client IP, rate limits and security logging.
import type { IncomingMessage } from 'node:http';

const TRUST_PROXY: boolean = process.env.TRUST_PROXY === '1';
const ORIGIN: string | undefined = process.env.ORIGIN?.replace(/\/$/, '');
const DEV: boolean = process.env.NODE_ENV !== 'production';

export interface Limiter {
	/** Returns false once the limit for this key is used up in the current window. */
	hit(key: string): boolean;
}

export interface ConnectionCounter {
	count(ip: string): number;
	add(ip: string): void;
	remove(ip: string): void;
}

/** Writes one JSON line per security event, so `docker compose logs app | grep security` finds them. */
export function securityLog(event: string, details: Record<string, unknown> = {}): void {
	console.warn(
		JSON.stringify({ t: new Date().toISOString(), type: 'security', event, ...details })
	);
}

/**
 * The client's IP. Behind Caddy (TRUST_PROXY=1) this is the first X-Forwarded-For entry,
 * which Caddy sets itself; otherwise the socket's own address.
 */
export function clientIp(req: IncomingMessage): string {
	if (TRUST_PROXY) {
		const xff: string | string[] | undefined = req.headers['x-forwarded-for'];
		const first: string | undefined = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
		if (first) return first;
	}
	return req.socket.remoteAddress ?? 'unknown';
}

function hostnameOf(url: string): string | null {
	try {
		return new URL(url).hostname;
	} catch {
		return null;
	}
}

function hostOf(url: string): string | null {
	try {
		return new URL(url).host;
	} catch {
		return null;
	}
}

/**
 * Only pages served by this app may open a game connection. Blocks cross-site WebSocket
 * hijacking and stands in for CORS, which browsers do not enforce on WebSockets.
 */
export function isAllowedOrigin(req: IncomingMessage): boolean {
	const origin: string | undefined = req.headers.origin;
	if (!origin) return false;
	if (ORIGIN) return origin === ORIGIN;
	if (DEV) {
		const hostname: string | null = hostnameOf(origin);
		return hostname === 'localhost' || hostname === '127.0.0.1';
	}
	// Production without ORIGIN: accept only the host the request was sent to.
	return hostOf(origin) === req.headers.host;
}

/** Fixed-window counter: `hit(key)` returns false once `limit` hits happen within `windowMs`. */
export function createLimiter(limit: number, windowMs: number): Limiter {
	const hits: Map<string, { count: number; reset: number }> = new Map();
	setInterval((): void => {
		const now: number = Date.now();
		for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
	}, windowMs).unref();
	return {
		hit(key: string): boolean {
			const now: number = Date.now();
			const entry: { count: number; reset: number } | undefined = hits.get(key);
			if (!entry || entry.reset <= now) {
				hits.set(key, { count: 1, reset: now + windowMs });
				return true;
			}
			entry.count += 1;
			return entry.count <= limit;
		}
	};
}

/** Counts open connections per IP. */
export function createConnectionCounter(): ConnectionCounter {
	const open: Map<string, number> = new Map();
	return {
		count(ip: string): number {
			return open.get(ip) ?? 0;
		},
		add(ip: string): void {
			open.set(ip, (open.get(ip) ?? 0) + 1);
		},
		remove(ip: string): void {
			const n: number = (open.get(ip) ?? 1) - 1;
			if (n <= 0) open.delete(ip);
			else open.set(ip, n);
		}
	};
}
