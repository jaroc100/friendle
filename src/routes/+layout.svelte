<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque';
	import { page } from '$app/state';
	import { t, ui } from '#lib/i18n.svelte.ts';
	import { homeTitle } from '#lib/seo.ts';
	import '#lib/styles/app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Screen readers and hyphenation follow the page's language.
	$effect((): void => {
		document.documentElement.lang = ui.lang;
	});

	// The server writes the first title (see hooks.server.ts); this keeps it current in the browser.
	$effect((): void => {
		const code: string | undefined = page.params.code;
		document.title = code ? `${t('room')} ${code.toUpperCase()} · Friendle` : homeTitle(ui.lang);
	});
</script>

{@render children()}
