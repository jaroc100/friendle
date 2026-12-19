import type { RequestHandler } from './$types';

// Everything may be crawled; room pages carry their own noindex. The sitemap needs a full URL.
export const GET: RequestHandler = ({ url }: { url: URL }): Response =>
	new Response(`User-agent: *\nAllow: /\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
		headers: {
			'content-type': 'text/plain; charset=utf-8',
			'cache-control': 'public, max-age=3600'
		}
	});
