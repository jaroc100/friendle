<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque';
	import '#lib/styles/app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Friendle</title>
</svelte:head>

{@render children()}
