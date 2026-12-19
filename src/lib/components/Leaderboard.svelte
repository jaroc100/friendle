<script lang="ts">
	import AvatarBadge from './AvatarBadge.svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import { averageTime, rankPlayers, type Ranked } from '#lib/ranking.ts';
	import { formatTime } from '#lib/time.ts';
	import type { PublicPlayer } from '#lib/types.ts';

	let {
		players,
		rounds,
		you,
		heading = true
	}: { players: PublicPlayer[]; rounds: number; you: string; heading?: boolean } = $props();

	const ranked: Ranked[] = $derived(rankPlayers(players));

	function stats(p: PublicPlayer): string {
		const parts: string[] = [t('solvedCount', { n: p.solved, total: rounds })];
		if (p.solved > 0) parts.push(t('avgTime', { time: formatTime(averageTime(p)) }));
		if (p.bestTimeMs !== null) parts.push(t('bestTime', { time: formatTime(p.bestTimeMs) }));
		return parts.join(' · ');
	}
</script>

<section class="leaderboard">
	{#if heading}<h2>{t('leaderboard')}</h2>{/if}
	<ol>
		{#each ranked as { player: p, place: rank } (p.id)}
			<li class:first={rank === 1}>
				<span class="place display" class:podium={rank <= 3}>{rank}</span>
				<AvatarBadge avatar={p.avatar} size={40} dim={!p.connected} />
				<span class="who">
					<span class="name">
						{p.name}
						{#if p.id === you}<span class="you-tag">{t('you')}</span>{/if}
					</span>
					<span class="stats">{stats(p)}</span>
				</span>
				<span class="pts display">{t('points', { n: p.score })}</span>
			</li>
		{/each}
	</ol>
</section>

<style>
	.leaderboard {
		text-align: left;
	}
	h2 {
		font-size: 1.9rem;
		margin-bottom: 1rem;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 1.2rem;
		padding: 0.8rem 1rem;
		border-radius: var(--radius);
	}
	li.first {
		background: color-mix(in srgb, var(--accent) 12%, transparent);
	}
	.you-tag {
		margin-left: 0.4rem;
		padding: 0.1rem 0.7rem;
		border-radius: 99.9rem;
		background: var(--surface-2);
		font-size: 1.2rem;
		font-weight: 600;
		color: var(--ink-2);
	}
	.place {
		width: 2.6rem;
		text-align: center;
		font-size: 1.9rem;
		font-weight: 800;
		color: var(--ink-2);
	}
	.place.podium {
		color: var(--ink);
	}
	.who {
		flex: 1;
		display: grid;
		min-width: 0;
	}
	.name {
		font-weight: 700;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.stats {
		font-size: 1.4rem;
		color: var(--ink-2);
	}
	.pts {
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
