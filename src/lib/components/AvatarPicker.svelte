<script lang="ts">
	import { AVATAR_STYLES, COLORS, STYLE_LABELS, randomSeed } from '#lib/avatars.ts';
	import type { AvatarStyle } from '#lib/avatars.ts';
	import type { Avatar } from '#lib/types.ts';
	import AvatarBadge from './AvatarBadge.svelte';

	let { avatar = $bindable() }: { avatar: Avatar } = $props();

	function shuffle(): void {
		avatar = { ...avatar, seed: randomSeed() };
	}

	function setStyle(style: AvatarStyle): void {
		avatar = { ...avatar, style };
	}

	function setColor(color: string): void {
		avatar = { ...avatar, color };
	}
</script>

<div class="picker">
	<div class="preview">
		<AvatarBadge {avatar} size={112} />
		<button type="button" class="btn shuffle" onclick={shuffle}>
			<span aria-hidden="true">🎲</span> Shuffle
		</button>
	</div>
	<div class="choices">
		<fieldset>
			<legend class="label">Style</legend>
			<div class="grid styles">
				{#each AVATAR_STYLES as style (style)}
					<button
						type="button"
						class="style"
						aria-pressed={avatar.style === style}
						onclick={(): void => setStyle(style)}
					>
						<AvatarBadge avatar={{ ...avatar, style }} size={44} />
						<span>{STYLE_LABELS[style]}</span>
					</button>
				{/each}
			</div>
		</fieldset>
		<fieldset>
			<legend class="label">Background</legend>
			<div class="grid colors">
				{#each COLORS as color (color)}
					<button
						type="button"
						class="swatch"
						style="--c: {color}"
						aria-pressed={avatar.color === color}
						aria-label="Background {color}"
						onclick={(): void => setColor(color)}
					></button>
				{/each}
			</div>
		</fieldset>
	</div>
</div>

<style>
	.picker {
		display: flex;
		gap: 1.25rem;
		align-items: flex-start;
	}
	.preview {
		display: grid;
		justify-items: center;
		gap: 0.75rem;
	}
	.shuffle {
		min-height: 40px;
		padding: 0 1rem;
		font-size: 0.9rem;
	}
	.choices {
		flex: 1;
		display: grid;
		gap: 0.9rem;
		min-width: 0;
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.style {
		display: grid;
		justify-items: center;
		gap: 0.2rem;
		padding: 0.35rem 0.35rem 0.25rem;
		border-radius: 14px;
		border: 1px solid transparent;
		background: var(--surface-2);
		font-size: 0.72rem;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}
	.style[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 1px var(--accent);
		color: var(--ink);
	}
	.swatch {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: 3px solid var(--surface);
		background: var(--c);
		box-shadow: 0 0 0 1px var(--line);
		cursor: pointer;
	}
	.swatch[aria-pressed='true'] {
		box-shadow: 0 0 0 2px var(--ink);
	}
	@media (max-width: 480px) {
		.picker {
			flex-direction: column;
			align-items: center;
		}
	}
</style>
