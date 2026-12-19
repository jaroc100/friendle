<script lang="ts">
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

<div class="board" role="grid" aria-label="Your guesses">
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
					aria-label={letter ? `${letter.toUpperCase()}${mark ? `, ${mark}` : ''}` : 'empty'}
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
		gap: 6px;
		width: min(100%, 330px);
		margin: 0 auto;
	}
	.row {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 6px;
	}
	.tile {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: 12px;
		border: 2px solid var(--line);
		background: var(--surface);
		font-family: var(--font-display), sans-serif;
		font-weight: 800;
		font-size: clamp(1.5rem, 7vw, 2rem);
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
			transform: translateX(-6px);
		}
		40%,
		80% {
			transform: translateX(6px);
		}
	}
</style>
