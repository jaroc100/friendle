<script lang="ts">
	import type { Mark } from '#lib/types.ts';
	let { rows, maxGuesses }: { rows: Mark[][]; maxGuesses: number } = $props();
</script>

<div class="mini" aria-hidden="true">
	{#each { length: maxGuesses }, r (r)}
		{#each { length: 5 }, c (c)}
			<span class={rows[r]?.[c] ?? ''}></span>
		{/each}
	{/each}
</div>

<style>
	.mini {
		display: grid;
		grid-template-columns: repeat(5, 9px);
		gap: 2px;
	}
	span {
		width: 9px;
		height: 9px;
		border-radius: 2px;
		background: var(--surface-2);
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
