<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque';
	import { ui } from '#lib/i18n.svelte.ts';
	import '#lib/styles/app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Screen readers and hyphenation follow the page's language.
	$effect((): void => {
		document.documentElement.lang = ui.lang;
	});
</script>

<svelte:head>
	<title>Friendle</title>
</svelte:head>

{@render children()}
