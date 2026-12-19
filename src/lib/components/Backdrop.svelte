<script lang="ts">
	/**
	 * The big ground motif: a Friendle board, cropped by the edge of the screen, spelling the
	 * name with the last word still being typed. Drawn in the ground's own tones, so it adds
	 * depth without competing with the content. Purely decorative.
	 */
	let { quiet = false }: { quiet?: boolean } = $props();

	type Tile = { letter: string; filled: boolean };
	const ROWS: readonly (readonly Tile[])[] = [
		[...'FRIEN'].map((letter: string): Tile => ({ letter, filled: true })),
		[...'DLE  '].map((letter: string): Tile => ({ letter: letter.trim(), filled: letter !== ' ' })),
		[...'     '].map((): Tile => ({ letter: '', filled: false }))
	];
</script>

<div class="backdrop" class:quiet aria-hidden="true">
	<div class="board">
		{#each ROWS as row, r (r)}
			{#each row as tile, c (c)}
				<span class="tile display" class:filled={tile.filled}>{tile.letter}</span>
			{/each}
		{/each}
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: -1;
		overflow: hidden;
		pointer-events: none;
		transition: opacity 0.4s ease;
	}
	.quiet {
		opacity: 0.45;
	}
	.board {
		/* One tile is about a fifth of the longer screen side. */
		--t: clamp(11rem, 19vmax, 28rem);
		position: absolute;
		right: calc(var(--t) * -0.75);
		bottom: calc(var(--t) * -0.8);
		display: grid;
		grid-template-columns: repeat(5, var(--t));
		gap: calc(var(--t) * 0.09);
		transform: rotate(-8deg);
		transform-origin: 100% 100%;
	}
	.tile {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: calc(var(--t) * 0.12);
		border: calc(var(--t) * 0.025) solid var(--deco-line);
		font-size: calc(var(--t) * 0.62);
		font-weight: 800;
		line-height: 1;
		letter-spacing: 0;
		color: var(--deco-letter);
	}
	.tile.filled {
		background: var(--deco-tile);
		border-color: var(--deco-tile);
	}
	/* Phones: the board moves up behind the lower half, a little smaller. */
	@media (max-width: 50rem) {
		.board {
			--t: clamp(9rem, 26vmin, 16rem);
			right: calc(var(--t) * -1.6);
			bottom: calc(var(--t) * -0.7);
		}
	}
	@media (forced-colors: active) {
		.backdrop {
			display: none;
		}
	}
</style>
