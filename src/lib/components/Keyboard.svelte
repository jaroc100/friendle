<script lang="ts">
	import type { Language, Mark, OwnGuess } from '#lib/types.ts';

	let {
		language,
		guesses,
		onkey
	}: { language: Language; guesses: OwnGuess[]; onkey: (key: string) => void } = $props();

	const LAYOUTS: Record<Language, string[]> = {
		en: ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'],
		de: ['qwertzuiopü', 'asdfghjklöä', '+yxcvbnm-']
	};
	const rank: Record<Mark, number> = { absent: 1, present: 2, correct: 3 };

	const marks: Record<string, Mark> = $derived.by((): Record<string, Mark> => {
		const best: Record<string, Mark> = {};
		for (const g of guesses)
			[...g.word].forEach((ch: string, i: number): void => {
				const m: Mark = g.marks[i];
				if (!best[ch] || rank[m] > rank[best[ch]]) best[ch] = m;
			});
		return best;
	});
</script>

<div class="keyboard" aria-label="Keyboard">
	{#each LAYOUTS[language] as row (row)}
		<div class="row">
			{#each [...row] as k (k)}
				{#if k === '+'}
					<button class="key wide" onclick={(): void => onkey('Enter')}>Enter</button>
				{:else if k === '-'}
					<button class="key wide" aria-label="Delete" onclick={(): void => onkey('Backspace')}>
						⌫
					</button>
				{:else}
					<button class="key {marks[k] ?? ''}" onclick={(): void => onkey(k)}>
						{k.toUpperCase()}
					</button>
				{/if}
			{/each}
		</div>
	{/each}
</div>

<style>
	.keyboard {
		display: grid;
		gap: 6px;
		width: min(100%, 520px);
		margin: 0 auto;
		user-select: none;
	}
	.row {
		display: flex;
		gap: 5px;
		justify-content: center;
	}
	.key {
		flex: 1;
		max-width: 46px;
		height: 54px;
		border: 0;
		border-radius: 10px;
		background: var(--surface-2);
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
	}
	.key.wide {
		flex: 1.6;
		max-width: 72px;
		font-size: 0.8rem;
	}
	.correct,
	.present,
	.absent {
		color: var(--tile-ink);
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
</style>
