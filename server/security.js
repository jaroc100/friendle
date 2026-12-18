// Request guards for the Socket.IO server: origin check, client IP, rate limits and security logging.

const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const ORIGIN = process.env.ORIGIN?.replace(/\/$/, '');
const DEV = process.env.NODE_ENV !== 'production';

/**
 * Writes one JSON line per security event, so `docker compose logs app | grep security` finds them.
 * @param {string} event
 * @param {Record<string, unknown>} [details]
 */
export function securityLog(event, details = {}) {
	console.warn(
		JSON.stringify({ t: new Date().toISOString(), type: 'security', event, ...details })
	);
}

/**
 * The client's IP. Behind Caddy (TRUST_PROXY=1) this is the first X-Forwarded-For entry,
 * which Caddy sets itself; otherwise the socket's own address.
 * @param {import('node:http').IncomingMessage} req
 */
export function clientIp(req) {
	if (TRUST_PROXY) {
		const xff = req.headers['x-forwarded-for'];
		const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
		if (first) return first;
	}
	return req.socket.remoteAddress ?? 'unknown';
}

/**
 * Only pages served by this app may open a game connection. Blocks cross-site WebSocket
 * hijacking and stands in for CORS, which browsers do not enforce on WebSockets.
 * @param {import('node:http').IncomingMessage} req
 */
export function isAllowedOrigin(req) {
	const origin = req.headers.origin;
	if (!origin) return false;
	if (ORIGIN) return origin === ORIGIN;
	if (DEV) {
		try {
			const { hostname } = new URL(origin);
			return hostname === 'localhost' || hostname === '127.0.0.1';
		} catch {
			return false;
		}
	}
	// Production without ORIGIN: accept only the host the request was sent to.
	try {
		return new URL(origin).host === req.headers.host;
	} catch {
		return false;
	}
}

/**
 * Fixed-window counter: `hit(key)` returns false once `limit` hits happen within `windowMs`.
 * @param {number} limit
 * @param {number} windowMs
 */
export function createLimiter(limit, windowMs) {
	/** @type {Map<string, { count: number, reset: number }>} */
	const hits = new Map();
	setInterval(() => {
		const now = Date.now();
		for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
	}, windowMs).unref();
	return {
		/** @param {string} key */
		hit(key) {
			const now = Date.now();
			const entry = hits.get(key);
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
export function createConnectionCounter() {
	/** @type {Map<string, number>} */
	const open = new Map();
	return {
		/** @param {string} ip */
		count: (ip) => open.get(ip) ?? 0,
		/** @param {string} ip */
		add(ip) {
			open.set(ip, (open.get(ip) ?? 0) + 1);
		},
		/** @param {string} ip */
		remove(ip) {
			const n = (open.get(ip) ?? 1) - 1;
			if (n <= 0) open.delete(ip);
			else open.set(ip, n);
		}
	};
}
