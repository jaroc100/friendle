<script lang="ts" module>
	import type { WordInfo as Info } from '#lib/types.ts';

	/**
	 * What was already looked up, so the card keeps its content when the round ends. Plain on
	 * purpose: it is only read when a card is created, never rendered.
	 */
	const opened: Record<string, { info: Info | null; showExamples: boolean } | undefined> = {};
</script>

<script lang="ts">
	import { errorText, t } from '#lib/i18n.svelte.ts';
	import { request } from '#lib/socket.ts';
	import type { Ack, ErrorCode, WordInfo, WordSense } from '#lib/types.ts';

	let { answer }: { answer: string } = $props();

	type Lookup = 'idle' | 'loading' | 'shown' | 'missing' | 'failed';

	// The card is re-created for every answer ({#key answer}), so reading the prop once is enough.
	// svelte-ignore state_referenced_locally
	const saved: { info: WordInfo | null; showExamples: boolean } | undefined = opened[answer];
	let lookup: Lookup = $state(saved ? (saved.info ? 'shown' : 'missing') : 'idle');
	let info: WordInfo | null = $state<WordInfo | null>(saved?.info ?? null);
	let showExamples: boolean = $state(saved?.showExamples ?? false);

	$effect((): void => {
		if (lookup === 'shown' || lookup === 'missing') opened[answer] = { info, showExamples };
	});
	let failure: ErrorCode = $state<ErrorCode>('lookupFailed');

	const examples: WordSense[] = $derived(
		info?.senses.filter((s: WordSense): boolean => s.example !== null) ?? []
	);

	async function showDefinition(): Promise<void> {
		lookup = 'loading';
		const res: Ack<{ info: WordInfo | null }> = await request<{ info: WordInfo | null }>(
			'word:define'
		);
		if (!res.ok) {
			failure = res.error;
			lookup = 'failed';
			return;
		}
		info = res.info;
		lookup = res.info ? 'shown' : 'missing';
	}
</script>

<div class="word-card">
	<p class="label">{t('wordWas')}</p>
	<p class="answer display">{answer.toUpperCase()}</p>

	<div class="lookup" aria-live="polite">
		{#if lookup === 'idle'}
			<button class="btn" onclick={showDefinition}>{t('showDefinition')}</button>
		{:else if lookup === 'loading'}
			<p class="muted">{t('lookingUp')}</p>
		{:else if lookup === 'missing'}
			<p class="muted">{t('noDefinition')}</p>
		{:else if lookup === 'failed'}
			<p class="muted">{errorText(failure)}</p>
			<button class="btn" onclick={showDefinition}>{t('tryAgain')}</button>
		{:else if info}
			<ol class="senses">
				{#each info.senses as sense, i (i)}
					<li>
						{#if sense.partOfSpeech}<span class="pos">{sense.partOfSpeech}</span>{/if}
						<span>{sense.definition}</span>
						{#if showExamples && sense.example}
							<q class="example">{sense.example}</q>
						{/if}
					</li>
				{/each}
			</ol>
			{#if !showExamples}
				<button
					class="btn"
					onclick={(): void => {
						showExamples = true;
					}}
				>
					{t('showExample')}
				</button>
			{:else if examples.length === 0}
				<p class="muted">{t('noExample')}</p>
			{/if}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external Wiktionary page -->
			<a class="source" href={info.sourceUrl} target="_blank" rel="noopener noreferrer">
				{t('source')}
			</a>
		{/if}
	</div>
</div>

<style>
	.word-card {
		display: grid;
		justify-items: center;
		gap: 0.4rem;
	}
	.label {
		margin: 0;
	}
	.answer {
		font-size: 4.25rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		margin: 0 0 0.8rem;
	}
	.lookup {
		display: grid;
		justify-items: center;
		gap: 1rem;
		width: 100%;
	}
	.muted {
		margin: 0;
		color: var(--ink-2);
	}
	.senses {
		margin: 0;
		padding: 0 0 0 2.4rem;
		display: grid;
		gap: 1rem;
		text-align: left;
		width: 100%;
	}
	.pos {
		display: block;
		font-size: 1.3rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	.example {
		display: block;
		margin-top: 0.4rem;
		font-style: italic;
		color: var(--ink-2);
	}
	.source {
		font-size: 1.3rem;
		color: var(--ink-2);
	}
</style>
