<script lang="ts">
	import { markText, t } from '#lib/i18n.svelte.ts';
	import type { Mark, OwnGuess } from '#lib/types.ts';

	interface Row {
		letters: string[];
		marks: Mark[];
		done: boolean;
		active?: boolean;
	}

	let {
		guesses,
		current,
		maxGuesses,
		shake = false
	}: { guesses: OwnGuess[]; current: string; maxGuesses: number; shake?: boolean } = $props();

	const rows: Row[] = $derived(
		Array.from({ length: maxGuesses }, (_: unknown, i: number): Row => {
			if (i < guesses.length)
				return { letters: [...guesses[i].word], marks: guesses[i].marks, done: true };
			if (i === guesses.length)
				return { letters: [...current], marks: [], done: false, active: true };
			return { letters: [], marks: [], done: false };
		})
	);
</script>

<div class="board" role="grid" aria-label={t('yourGuesses')}>
	{#each rows as row, r (r)}
		<div class="row" class:shake={shake && row.active} role="row">
			{#each { length: 5 }, c (c)}
				{@const letter = row.letters[c] ?? ''}
				{@const mark = row.marks[c]}
				<div
					class="tile {mark ?? ''}"
					class:filled={letter && !row.done}
					class:revealed={row.done}
					style="--i: {c}"
					role="gridcell"
					aria-label={letter
						? `${letter.toUpperCase()}${mark ? `, ${markText(mark)}` : ''}`
						: t('empty')}
				>
					{letter.toUpperCase()}
				</div>
			{/each}
		</div>
	{/each}
</div>

<style>
	.board {
		display: grid;
		gap: 0.6rem;
		/* Shrinks on short screens so the keyboard stays visible without scrolling. */
		/* --chrome: height of everything else on screen (header, friends, keyboard). */
		--chrome: 49rem;
		width: min(100%, 33rem, max(24rem, calc((100dvh - var(--chrome)) * 0.83)));
		margin: 0 auto;
		/* Letter size follows the board width (cqi), so tiles never grow when filled. */
		container-type: inline-size;
	}
	.row {
		display: grid;
		/* minmax(0, 1fr): columns stay equal and ignore the width of their letters. */
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.6rem;
	}
	.tile {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 1.2rem;
		border: 0.2rem solid var(--line);
		background: var(--surface);
		font-family: var(--font-display), sans-serif;
		font-weight: 800;
		min-width: 0;
		font-size: min(3.4rem, 10cqi);
		line-height: 1;
	}
	.tile.filled {
		border-color: var(--ink-2);
		animation: pop 0.1s ease-out;
	}
	.tile.revealed {
		border-color: transparent;
		color: var(--tile-ink);
		animation: flip 0.45s ease both;
		animation-delay: calc(var(--i) * 0.12s);
	}
	.correct {
		background: var(--correct);
	}
	.present {
		background: var(--present);
	}
	.absent {
		background: var(--absent);
	}
	.shake {
		animation: shake 0.4s;
	}
	/* On wide screens the friends sit beside the board, not above it. */
	@media (width > 50rem) {
		.board {
			--chrome: 34rem;
		}
	}
	@keyframes pop {
		50% {
			transform: scale(1.08);
		}
	}
	@keyframes flip {
		0% {
			transform: rotateX(90deg);
		}
		100% {
			transform: rotateX(0);
		}
	}
	@keyframes shake {
		20%,
		60% {
			transform: translateX(-0.6rem);
		}
		40%,
		80% {
			transform: translateX(0.6rem);
		}
	}
</style>
