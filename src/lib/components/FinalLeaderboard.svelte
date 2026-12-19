<script lang="ts">
	import AvatarBadge from './AvatarBadge.svelte';
	import Leaderboard from './Leaderboard.svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import { rankPlayers, type Ranked } from '#lib/ranking.ts';
	import type { RoomState } from '#lib/types.ts';

	let {
		room,
		isHost,
		onplayagain,
		onhome,
		onsettings,
		onback
	}: {
		room: RoomState;
		isHost: boolean;
		onplayagain: () => void;
		onhome: () => void;
		onsettings: () => void;
		onback: () => void;
	} = $props();

	const ranked: Ranked[] = $derived(rankPlayers(room.players));
	const winners: Ranked[] = $derived(ranked.filter((r: Ranked): boolean => r.place === 1));
	// Podium order: second, first, third, so the winner stands in the middle.
	const podium: Ranked[] = $derived(
		[ranked[1], ranked[0], ranked[2]].filter((r: Ranked | undefined): r is Ranked => !!r)
	);
	const headline: string = $derived(
		winners.length > 1
			? t('tie')
			: winners[0]?.player.id === room.you
				? t('youWin')
				: t('wins', { name: winners[0]?.player.name ?? '' })
	);

	let heading: HTMLHeadingElement | undefined = $state<HTMLHeadingElement | undefined>();
	// Moves focus to the new view, so screen readers announce it.
	$effect((): void => {
		heading?.focus();
	});
</script>

<section class="final" aria-labelledby="final-title">
	<p class="eyebrow">{t('gameOver')}</p>
	<h1 id="final-title" class="display" tabindex="-1" bind:this={heading}>{headline}</h1>

	<ol class="podium" aria-label={t('leaderboard')}>
		{#each podium as { player, place } (player.id)}
			<li class="step" class:first={place === 1} style="--place: {place}">
				<AvatarBadge avatar={player.avatar} size={place === 1 ? 96 : 64} dim={!player.connected} />
				<span class="name">{player.name}</span>
				<span class="pts">{t('points', { n: player.score })}</span>
				<span class="block display" aria-hidden="true">{place}</span>
			</li>
		{/each}
	</ol>

	<div class="card list">
		<h2 class="sr-only">{t('leaderboard')}</h2>
		<Leaderboard
			players={room.players}
			rounds={room.settings.rounds}
			you={room.you}
			heading={false}
		/>
	</div>

	<div class="actions">
		{#if isHost}
			<button class="btn primary" onclick={onplayagain}>{t('playAgain')}</button>
		{/if}
		<button class="btn" onclick={onhome}>{t('backToStart')}</button>
	</div>
	{#if !isHost}<p class="muted">{t('hostCanRestart')}</p>{/if}
	<div class="links">
		{#if isHost}<button class="link" onclick={onsettings}>{t('changeSettings')}</button>{/if}
		<button class="link" onclick={onback}>{t('backToRound')}</button>
	</div>
</section>

<style>
	.final {
		width: min(100%, 56rem);
		margin: 0 auto;
		display: grid;
		justify-items: center;
		gap: 2rem;
		text-align: center;
		padding-block: 1rem 3rem;
	}
	.eyebrow {
		margin: 0;
		font-size: 1.4rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-2);
	}
	h1 {
		margin: -1.2rem 0 0;
		font-size: clamp(3.4rem, 9vw, 5.6rem);
		font-weight: 800;
		line-height: 1.05;
	}
	h1:focus {
		outline: none;
	}
	.podium {
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		gap: 1.2rem;
		width: 100%;
	}
	.step {
		flex: 1;
		max-width: 16rem;
		min-width: 0;
		display: grid;
		justify-items: center;
		gap: 0.4rem;
	}
	.name {
		max-width: 100%;
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.pts {
		font-size: 1.4rem;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	/* Block heights: first 12rem, second 8.5rem, third 5rem. */
	.block {
		width: 100%;
		height: calc(15.5rem - var(--place) * 3.5rem);
		margin-top: 0.6rem;
		display: grid;
		place-items: center;
		border-radius: var(--radius) var(--radius) 0.4rem 0.4rem;
		background: var(--surface-2);
		font-size: 3.4rem;
		font-weight: 800;
		color: var(--ink-2);
	}
	.first .block {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.list {
		width: 100%;
		padding: 1.2rem;
		text-align: left;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1.2rem;
		width: 100%;
	}
	/* Side by side when they fit on one line each, stacked otherwise. */
	.actions .btn {
		flex: 1 1 20rem;
		max-width: 28rem;
		white-space: nowrap;
	}
	.muted {
		margin: -0.8rem 0 0;
		color: var(--ink-2);
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0 2rem;
		margin-top: -1rem;
	}
	.link {
		min-height: 4.4rem;
		border: 0;
		background: none;
		color: var(--ink-2);
		text-decoration: underline;
		cursor: pointer;
	}
	@media (hover: hover) {
		.link:hover {
			color: var(--ink);
		}
	}
</style>
