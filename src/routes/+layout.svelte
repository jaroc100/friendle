<script lang="ts">
	import '@fontsource-variable/bricolage-grotesque';
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Friendle</title>
</svelte:head>

{@render children()}
