import type { PublicPlayer } from './types.ts';

export interface Ranked {
	player: PublicPlayer;
	/** 1-based; players with the same points share a place. */
	place: number;
}

/** Average time of the solved rounds, or Infinity when none was solved. */
export function averageTime(p: PublicPlayer): number {
	return p.solved > 0 ? p.solvedTimeMs / p.solved : Infinity;
}

/** Game ranking: points decide, equal points go to the faster average, then the name. */
export function rankPlayers(players: readonly PublicPlayer[]): Ranked[] {
	const sorted: PublicPlayer[] = [...players].sort(
		(a: PublicPlayer, b: PublicPlayer): number =>
			b.score - a.score || averageTime(a) - averageTime(b) || a.name.localeCompare(b.name)
	);
	const ranked: Ranked[] = [];
	sorted.forEach((player: PublicPlayer, i: number): void => {
		const previous: Ranked | undefined = ranked[i - 1];
		const place: number =
			previous && previous.player.score === player.score ? previous.place : i + 1;
		ranked.push({ player, place });
	});
	return ranked;
}
