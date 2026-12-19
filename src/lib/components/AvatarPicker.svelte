<script lang="ts">
	import { COLORS, EMOJIS } from '#lib/profile.svelte.ts';
	import type { Avatar } from '#lib/types.ts';
	import AvatarBadge from './AvatarBadge.svelte';

	let { avatar = $bindable() }: { avatar: Avatar } = $props();
</script>

<div class="picker">
	<AvatarBadge {avatar} size={88} />
	<div class="choices">
		<fieldset>
			<legend class="label">Avatar</legend>
			<div class="grid emojis">
				{#each EMOJIS as emoji (emoji)}
					<button
						type="button"
						class="choice"
						aria-pressed={avatar.emoji === emoji}
						aria-label={emoji}
						onclick={(): void => {
							avatar = { ...avatar, emoji };
						}}
					>
						{emoji}
					</button>
				{/each}
			</div>
		</fieldset>
		<fieldset>
			<legend class="label">Color</legend>
			<div class="grid colors">
				{#each COLORS as color (color)}
					<button
						type="button"
						class="swatch"
						style="--c: {color}"
						aria-pressed={avatar.color === color}
						aria-label="Color {color}"
						onclick={(): void => {
							avatar = { ...avatar, color };
						}}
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
	.choices {
		flex: 1;
		display: grid;
		gap: 0.75rem;
	}
	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}
	.choice {
		width: 44px;
		height: 44px;
		border-radius: 12px;
		border: 1px solid transparent;
		background: var(--surface-2);
		font-size: 1.35rem;
		cursor: pointer;
	}
	.choice[aria-pressed='true'] {
		border-color: var(--accent);
		box-shadow: inset 0 0 0 1px var(--accent);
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
