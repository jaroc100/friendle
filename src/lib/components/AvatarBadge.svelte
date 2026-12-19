<script lang="ts">
	import type { Avatar } from '#lib/types.ts';
	let {
		avatar,
		size = 40,
		dim = false
	}: { avatar: Avatar; size?: number; dim?: boolean } = $props();
</script>

<span class="avatar" class:dim style="--c: {avatar.color}; --s: {size}px" aria-hidden="true">
	{avatar.emoji}
</span>

<style>
	.avatar {
		display: inline-grid;
		place-items: center;
		flex: none;
		width: var(--s);
		height: var(--s);
		border-radius: 38%;
		background: color-mix(in oklab, var(--c) 28%, var(--surface));
		box-shadow: inset 0 0 0 2px var(--c);
		font-size: calc(var(--s) * 0.55);
		line-height: 1;
	}
	.dim {
		filter: grayscale(1);
		opacity: 0.5;
	}
</style>
