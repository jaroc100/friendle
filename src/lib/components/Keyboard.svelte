<script lang="ts">
	import { markText, t } from '#lib/i18n.svelte.ts';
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

<div class="keyboard" role="group" aria-label={t('keyboard')}>
	{#each LAYOUTS[language] as row (row)}
		<div class="row">
			{#each [...row] as k (k)}
				{#if k === '+'}
					<button class="key wide" onclick={(): void => onkey('Enter')}>{t('enter')}</button>
				{:else if k === '-'}
					<button
						class="key wide"
						aria-label={t('delete')}
						onclick={(): void => onkey('Backspace')}
					>
						⌫
					</button>
				{:else}
					<button
						class="key {marks[k] ?? ''}"
						aria-label={marks[k] ? `${k.toUpperCase()}, ${markText(marks[k])}` : undefined}
						onclick={(): void => onkey(k)}
					>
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
		gap: 0.6rem;
		width: min(100%, 52rem);
		margin: 0 auto;
		user-select: none;
	}
	.row {
		display: flex;
		gap: 0.5rem;
		justify-content: center;
	}
	.key {
		flex: 1;
		max-width: 4.6rem;
		/* Slightly shorter keys on short screens, never below the 44 pt touch target. */
		height: clamp(4.4rem, 6.5dvh, 5.4rem);
		border: 0;
		border-radius: 1rem;
		background: var(--surface-2);
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
	}
	.key.wide {
		flex: 1.6;
		max-width: 7.2rem;
		font-size: 1.36rem;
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
		background: var(--absent-key);
		color: var(--absent-key-ink);
	}
	@media (hover: hover) {
		.key:not(.correct, .present, .absent):hover {
			background: color-mix(in srgb, var(--surface-2) 85%, var(--ink));
		}
	}
	@media (max-width: 26.25rem) {
		.keyboard {
			gap: 0.5rem;
		}
		.row {
			gap: 0.4rem;
		}
	}
</style>
