<script lang="ts">
	import AvatarBadge from './AvatarBadge.svelte';
	import { t } from '#lib/i18n.svelte.ts';
	import { formatTime } from '#lib/time.ts';
	import type { PublicPlayer } from '#lib/types.ts';

	let { players }: { players: PublicPlayer[] } = $props();

	// Most points first; among players who didn't solve it, the one who got further first.
	const ranked: PublicPlayer[] = $derived(
		[...players].sort(
			(a: PublicPlayer, b: PublicPlayer): number =>
				b.roundPoints - a.roundPoints ||
				(a.roundTimeMs ?? Infinity) - (b.roundTimeMs ?? Infinity) ||
				a.name.localeCompare(b.name)
		)
	);

	function detail(p: PublicPlayer): string {
		if (p.status === 'solved' && p.roundTimeMs !== null) {
			return t('solvedIn', { n: p.rows.length, time: formatTime(p.roundTimeMs) });
		}
		return p.rows.length === 0 ? t('satOut') : t('notSolved');
	}
</script>

<section class="results">
	<h2>{t('thisRound')}</h2>
	<ol>
		{#each ranked as p (p.id)}
			<li>
				<AvatarBadge avatar={p.avatar} size={32} dim={!p.connected} />
				<span class="who">
					<span class="name">{p.name}</span>
					<span class="detail">{detail(p)}</span>
				</span>
				<span class="pts" class:zero={p.roundPoints === 0}>
					{t('plusPoints', { n: p.roundPoints })}
				</span>
			</li>
		{/each}
	</ol>
</section>

<style>
	.results {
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
		gap: 1rem;
	}
	li {
		display: flex;
		align-items: center;
		gap: 1.2rem;
	}
	.who {
		flex: 1;
		display: grid;
		min-width: 0;
	}
	.name {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.detail {
		font-size: 1.4rem;
		color: var(--ink-2);
	}
	.pts {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--correct);
	}
	.pts.zero {
		color: var(--ink-2);
	}
</style>
