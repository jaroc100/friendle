import type { RequestEvent } from '@sveltejs/kit';
import type { Handle, ResolveOptions } from '@sveltejs/kit/hooks';
import { headTags, preferredLanguage } from '#lib/seo.ts';
import type { Language } from '#lib/types.ts';

/**
 * Fills the placeholders in app.html: the page language, the title and the tags for search
 * engines and link previews. The room page renders in the browser only, and preview bots don't
 * run JavaScript, so these have to come from the server.
 */
export const handle: Handle = async ({
	event,
	resolve
}: {
	event: RequestEvent;
	resolve: (event: RequestEvent, opts?: ResolveOptions) => Promise<Response>;
}): Promise<Response> => {
	const lang: Language = preferredLanguage(event.request.headers.get('accept-language'));
	const code: string | undefined = event.params.code;
	const room: string | null =
		event.route.id === '/room/[code]' && code && /^[A-Za-z]{4}$/.test(code)
			? code.toUpperCase()
			: null;
	// Known pages get the full set; error pages only a title and noindex.
	const head: string = event.route.id
		? headTags({ origin: event.url.origin, lang, room })
		: '<title>Friendle</title>\n\t\t<meta name="robots" content="noindex" />';

	return resolve(event, {
		transformPageChunk: ({ html }: { html: string; done: boolean }): string =>
			html.replace('%friendle.lang%', lang).replace('<!-- friendle:head -->', head)
	});
};
