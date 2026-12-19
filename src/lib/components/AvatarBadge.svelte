<script lang="ts">
	import { avatarUri } from '#lib/dicebear.ts';
	import type { Avatar } from '#lib/types.ts';

	let {
		avatar,
		size = 40,
		dim = false
	}: { avatar: Avatar; size?: number; dim?: boolean } = $props();

	let src: string = $state('');

	$effect((): (() => void) => {
		const current: Avatar = avatar;
		let cancelled: boolean = false;
		avatarUri(current).then((uri: string): void => {
			if (!cancelled) src = uri;
		});
		return (): void => {
			cancelled = true;
		};
	});
</script>

<span class="avatar" class:dim style="--c: {avatar.color}; --s: {size / 10}rem" aria-hidden="true">
	{#if src}<img {src} alt="" width={size} height={size} />{/if}
</span>

<style>
	.avatar {
		display: inline-block;
		flex: none;
		width: var(--s);
		height: var(--s);
		border-radius: 30%;
		overflow: hidden;
		background: var(--c);
		box-shadow: 0 0 0 0.2rem var(--surface);
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
	}
	.dim {
		filter: grayscale(1);
		opacity: 0.5;
	}
</style>
