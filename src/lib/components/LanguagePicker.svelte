<script lang="ts">
	import { LANGUAGE_NAMES } from '#lib/i18n.svelte.ts';
	import type { Language } from '#lib/types.ts';

	let {
		value,
		labelledby,
		disabled = false,
		onchange
	}: {
		value: Language;
		labelledby: string;
		disabled?: boolean;
		onchange: (lang: Language) => void;
	} = $props();

	const LANGUAGES: readonly Language[] = ['en', 'de'];
</script>

<div class="segmented" role="radiogroup" aria-labelledby={labelledby}>
	{#each LANGUAGES as lang (lang)}
		<button
			type="button"
			role="radio"
			{lang}
			aria-checked={value === lang}
			{disabled}
			onclick={(): void => onchange(lang)}
		>
			{LANGUAGE_NAMES[lang]}
		</button>
	{/each}
</div>

<style>
	.segmented {
		display: grid;
		grid-template-columns: 1fr 1fr;
		background: var(--surface-2);
		border-radius: 99.9rem;
		padding: 0.4rem;
	}
	button {
		min-height: 4.4rem;
		border: 0;
		border-radius: 99.9rem;
		background: transparent;
		font-weight: 600;
		cursor: pointer;
	}
	button[aria-checked='true'] {
		background: var(--surface);
		box-shadow:
			var(--shadow),
			0 0 0 0.1rem var(--line);
	}
	button:disabled {
		cursor: default;
	}
	@media (hover: hover) {
		button:not(:disabled, [aria-checked='true']):hover {
			background: color-mix(in srgb, var(--surface-2) 85%, var(--ink));
		}
	}
</style>
