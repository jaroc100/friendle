<script lang="ts">
	import { AVATAR_STYLES, COLORS, randomSeed } from '#lib/avatars.ts';
	import { styleLabel, t } from '#lib/i18n.svelte.ts';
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
			<span aria-hidden="true">🎲</span>
			{t('shuffle')}
		</button>
	</div>
	<div class="choices">
		<fieldset>
			<legend class="label">{t('style')}</legend>
			<div class="grid styles">
				{#each AVATAR_STYLES as style (style)}
					<button
						type="button"
						class="style"
						aria-pressed={avatar.style === style}
						onclick={(): void => setStyle(style)}
					>
						<AvatarBadge avatar={{ ...avatar, style }} size={44} />
						<span>{styleLabel(style)}</span>
					</button>
				{/each}
			</div>
		</fieldset>
		<fieldset>
			<legend class="label">{t('background')}</legend>
			<div class="grid colors">
				{#each COLORS as color, i (color)}
					<button
						type="button"
						class="swatch"
						style="--c: {color}"
						aria-pressed={avatar.color === color}
						aria-label={t('color', { n: i + 1, total: COLORS.length })}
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
		gap: 2.125rem;
		align-items: flex-start;
	}
	.preview {
		display: grid;
		justify-items: center;
		gap: 1.275rem;
	}
	.shuffle {
		min-height: 4.4rem;
		padding: 0 1.7rem;
		font-size: 1.53rem;
	}
	.choices {
		flex: 1;
		display: grid;
		gap: 1.53rem;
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
		gap: 0.68rem;
	}
	.style {
		display: grid;
		justify-items: center;
		gap: 0.34rem;
		padding: 0.595rem 0.595rem 0.425rem;
		border-radius: 1.4rem;
		border: 0.1rem solid transparent;
		background: var(--surface-2);
		font-size: 1.224rem;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}
	.style[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 0.1rem var(--accent);
		color: var(--ink);
	}
	.swatch {
		width: 4rem;
		height: 4rem;
		border-radius: 50%;
		border: 0.3rem solid var(--surface);
		background: var(--c);
		box-shadow: 0 0 0 0.1rem var(--line);
		cursor: pointer;
	}
	.swatch[aria-pressed='true'] {
		box-shadow: 0 0 0 0.2rem var(--ink);
	}
	@media (hover: hover) {
		.style:hover {
			color: var(--ink);
			background: color-mix(in srgb, var(--surface-2) 88%, var(--ink));
		}
		.swatch:hover {
			transform: scale(1.08);
		}
	}
	.swatch {
		transition: transform 0.12s ease;
	}
	@media (max-width: 30rem) {
		.picker {
			flex-direction: column;
			align-items: center;
		}
	}
</style>
