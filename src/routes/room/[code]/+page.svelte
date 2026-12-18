<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import AvatarBadge from '#lib/components/AvatarBadge.svelte';
	import AvatarPicker from '#lib/components/AvatarPicker.svelte';
	import Board from '#lib/components/Board.svelte';
	import Keyboard from '#lib/components/Keyboard.svelte';
	import MiniBoard from '#lib/components/MiniBoard.svelte';
	import { profile, saveProfile } from '#lib/profile.svelte';
	import { getSocket, request } from '#lib/socket';
	import type { RoomState } from '#lib/types';

	const code = $derived(page.params.code!.toUpperCase());

	let room = $state<RoomState | null>(null);
	let joinError = $state('');
	let needsProfile = $state(!profile.name.trim());
	let current = $state('');
	let toast = $state('');
	let shake = $state(false);
	let copied = $state(false);

	const me = $derived(room?.players.find((p) => p.id === profile.playerId));
	const isHost = $derived(room?.hostId === profile.playerId);
	const others = $derived(room?.players.filter((p) => p.id !== profile.playerId) ?? []);
	const standings = $derived(
		[...(room?.players ?? [])].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
	);
	const canType = $derived(room?.phase === 'playing' && me?.status === 'playing');
	const letterPattern = $derived(room?.settings.language === 'de' ? /^[a-zäöü]$/ : /^[a-z]$/);

	async function join() {
		joinError = '';
		const res = await request('room:join', { code, ...profile });
		if (!res.ok) joinError = res.error;
	}

	onMount(() => {
		const socket = getSocket();
		const onState = (s: RoomState) => {
			if (s.round !== room?.round || s.phase !== room?.phase) current = '';
			room = s;
		};
		// Re-joins automatically after a dropped connection, e.g. a phone going to sleep.
		const onConnect = () => !needsProfile && join();
		socket.on('room:state', onState);
		socket.on('connect', onConnect);
		if (!needsProfile && socket.connected) join();
		return () => {
			socket.off('room:state', onState);
			socket.off('connect', onConnect);
			socket.emit('room:leave');
		};
	});

	function saveAndJoin(e: SubmitEvent) {
		e.preventDefault();
		if (!profile.name.trim()) return;
		saveProfile();
		needsProfile = false;
		join();
	}

	function flash(message: string) {
		toast = message;
		shake = true;
		setTimeout(() => (shake = false), 400);
		setTimeout(() => toast === message && (toast = ''), 1800);
	}

	async function submit() {
		if ([...current].length !== 5) return flash('Not enough letters');
		const res = await request('game:guess', { word: current });
		if (res.ok) current = '';
		else flash(res.error);
	}

	function onkey(key: string) {
		if (!canType) return;
		if (key === 'Enter') submit();
		else if (key === 'Backspace') current = [...current].slice(0, -1).join('');
		else if (letterPattern.test(key) && [...current].length < 5) current += key;
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if ((e.target as HTMLElement)?.closest('input, select, textarea')) return;
		onkey(e.key.length === 1 ? e.key.toLowerCase() : e.key);
	}

	async function copyLink() {
		await navigator.clipboard.writeText(location.href);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}

	const statusText = (s: string, n: number) =>
		s === 'solved'
			? `Solved in ${n}`
			: s === 'failed'
				? 'Out of guesses'
				: n
					? `${n} of 6`
					: 'Thinking…';
</script>

<svelte:window {onkeydown} />

<main>
	<header class="top">
		<a href="/" class="logo display">Friend<span>le</span></a>
		<button class="room-code" onclick={copyLink} title="Copy invite link">
			<span class="label">Room</span>
			<span class="display">{code}</span>
			<span class="hint">{copied ? 'Link copied' : 'Copy link'}</span>
		</button>
	</header>

	{#if needsProfile}
		<form class="card narrow" onsubmit={saveAndJoin}>
			<h2>Join room {code}</h2>
			<label class="label" for="name">Your name</label>
			<input
				id="name"
				class="field"
				maxlength="20"
				bind:value={profile.name}
				autocomplete="nickname"
			/>
			<div style="height: 1rem"></div>
			<AvatarPicker bind:avatar={profile.avatar} />
			<div style="height: 1rem"></div>
			<button class="btn primary" type="submit" disabled={!profile.name.trim()}>Join Room</button>
		</form>
	{:else if joinError}
		<div class="card narrow">
			<h2>Can't join {code}</h2>
			<p class="error">{joinError}</p>
			<button class="btn" onclick={() => goto('/')}>Back to Start</button>
		</div>
	{:else if !room}
		<p class="muted center">Connecting…</p>
	{:else if room.phase === 'lobby'}
		<section class="lobby">
			<div class="card">
				<h2>Players <span class="muted">{room.players.length}</span></h2>
				<ul class="players">
					{#each room.players as p (p.id)}
						<li>
							<AvatarBadge avatar={p.avatar} />
							<span class="name">{p.name}</span>
							{#if p.id === room.hostId}<span class="tag">Host</span>{/if}
							{#if p.id === profile.playerId}<span class="tag subtle">You</span>{/if}
						</li>
					{/each}
				</ul>
				{#if room.players.length < 2}
					<p class="muted">Share the room code so friends can join.</p>
				{/if}
			</div>

			<div class="card">
				<h2>Game Settings</h2>
				<label class="label" for="rounds">Rounds</label>
				<div class="stepper">
					<button
						class="btn"
						aria-label="Fewer rounds"
						disabled={!isHost || room.settings.rounds <= 1}
						onclick={() => request('room:settings', { rounds: room!.settings.rounds - 1 })}
					>
						−
					</button>
					<output id="rounds" class="display">{room.settings.rounds}</output>
					<button
						class="btn"
						aria-label="More rounds"
						disabled={!isHost || room.settings.rounds >= 10}
						onclick={() => request('room:settings', { rounds: room!.settings.rounds + 1 })}
					>
						+
					</button>
				</div>
				<span class="label" id="lang-label">Language</span>
				<div class="segmented" role="radiogroup" aria-labelledby="lang-label">
					{#each [['en', 'English'], ['de', 'Deutsch']] as [value, text] (value)}
						<button
							role="radio"
							aria-checked={room.settings.language === value}
							disabled={!isHost}
							onclick={() => request('room:settings', { language: value })}
						>
							{text}
						</button>
					{/each}
				</div>
				{#if isHost}
					<button class="btn primary full" onclick={() => request('game:start')}>Start Game</button>
				{:else}
					<p class="muted">Waiting for the host to start.</p>
				{/if}
			</div>
		</section>
	{:else}
		<section class="game">
			<div class="play">
				<p class="round muted">
					Round {room.round} of {room.settings.rounds} · {room.settings.language === 'de'
						? 'Deutsch'
						: 'English'}
				</p>
				<div class="board-wrap">
					<Board
						guesses={room.guesses}
						current={canType ? current : ''}
						maxGuesses={room.maxGuesses}
						{shake}
					/>
					{#if toast}<div class="toast" role="status">{toast}</div>{/if}
				</div>

				{#if room.phase === 'playing'}
					{#if me?.status === 'solved'}
						<p class="center done">You got it! Waiting for the others…</p>
					{:else if me?.status === 'failed'}
						<p class="center done">Out of guesses. Waiting for the others…</p>
					{/if}
					<Keyboard language={room.settings.language} guesses={room.guesses} {onkey} />
				{:else}
					<div class="card result">
						<p class="label">The word was</p>
						<p class="answer display">{room.answer?.toUpperCase()}</p>
						{#if room.phase === 'finished'}
							<h2>Final Standings</h2>
							<ol class="standings">
								{#each standings as p, i (p.id)}
									<li>
										<span class="place display">{i + 1}</span>
										<AvatarBadge avatar={p.avatar} size={32} />
										<span class="name">{p.name}</span>
										<span class="pts">{p.score} pts</span>
									</li>
								{/each}
							</ol>
							{#if isHost}
								<div class="row-btns">
									<button class="btn" onclick={() => request('game:lobby')}>Back to Lobby</button>
									<button class="btn primary" onclick={() => request('game:start')}>
										Play Again
									</button>
								</div>
							{:else}
								<p class="muted">Waiting for the host.</p>
							{/if}
						{:else if isHost}
							<button class="btn primary full" onclick={() => request('game:next')}>
								Next Round
							</button>
						{:else}
							<p class="muted">Waiting for the host to start the next round.</p>
						{/if}
					</div>
				{/if}
			</div>

			<aside class="friends" aria-label="Other players">
				{#each others as p (p.id)}
					<div
						class="friend card"
						class:solved={p.status === 'solved'}
						class:failed={p.status === 'failed'}
					>
						<AvatarBadge avatar={p.avatar} size={36} dim={!p.connected} />
						<div class="who">
							<span class="name">{p.name}</span>
							<span class="status">
								{p.connected ? statusText(p.status, p.rows.length) : 'Left'}
							</span>
							<span class="pts">{p.score} pts</span>
						</div>
						<MiniBoard rows={p.rows} maxGuesses={room.maxGuesses} />
					</div>
				{:else}
					<p class="muted">You're playing solo. Share the code {code} to add friends.</p>
				{/each}
				{#if me}
					<p class="muted my-score">Your score: <strong>{me.score} pts</strong></p>
				{/if}
			</aside>
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 1040px;
		margin: 0 auto;
		padding: 1rem 1.25rem 2rem;
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 1.25rem;
	}
	.logo {
		font-size: 1.75rem;
		font-weight: 800;
		color: var(--ink);
		text-decoration: none;
	}
	.logo span {
		color: var(--accent);
	}
	.room-code {
		display: grid;
		grid-template-columns: auto auto;
		column-gap: 0.5rem;
		align-items: baseline;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 0.4rem 0.9rem;
		cursor: pointer;
	}
	.room-code .label {
		margin: 0;
	}
	.room-code .display {
		font-size: 1.4rem;
		font-weight: 800;
		letter-spacing: 0.15em;
	}
	.room-code .hint {
		grid-column: 1 / -1;
		font-size: 0.75rem;
		color: var(--ink-2);
	}
	.narrow {
		max-width: 520px;
		margin: 2rem auto;
		display: grid;
		gap: 0.25rem;
	}
	.narrow h2 {
		margin-bottom: 0.75rem;
	}
	.muted {
		color: var(--ink-2);
	}
	.center {
		text-align: center;
	}

	/* Lobby */
	.lobby {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.25rem;
	}
	.lobby h2 {
		margin-bottom: 1rem;
	}
	.players {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.players li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.name {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tag {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0.15rem 0.55rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.tag.subtle {
		background: var(--surface-2);
		color: var(--ink-2);
	}
	.stepper {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}
	.stepper .btn {
		width: 48px;
		padding: 0;
		font-size: 1.25rem;
	}
	.stepper output {
		font-size: 2rem;
		font-weight: 800;
		min-width: 2ch;
		text-align: center;
	}
	.segmented {
		display: grid;
		grid-template-columns: 1fr 1fr;
		background: var(--surface-2);
		border-radius: 999px;
		padding: 4px;
		margin-bottom: 1.5rem;
	}
	.segmented button {
		min-height: 40px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		font-weight: 600;
		cursor: pointer;
	}
	.segmented button[aria-checked='true'] {
		background: var(--surface);
		box-shadow:
			var(--shadow),
			0 0 0 1px var(--line);
	}
	.segmented button:disabled {
		cursor: default;
	}
	.full {
		width: 100%;
	}

	/* Game */
	.game {
		display: grid;
		grid-template-columns: 1fr 300px;
		gap: 1.5rem;
		align-items: start;
	}
	.play {
		display: grid;
		gap: 1rem;
	}
	.round {
		text-align: center;
		margin: 0;
		font-weight: 600;
	}
	.board-wrap {
		position: relative;
	}
	.toast {
		position: absolute;
		top: -0.5rem;
		left: 50%;
		transform: translateX(-50%);
		background: var(--ink);
		color: var(--bg);
		padding: 0.5rem 1rem;
		border-radius: 999px;
		font-weight: 700;
		font-size: 0.9rem;
	}
	.done {
		margin: 0;
		font-weight: 600;
	}
	.result {
		text-align: center;
		width: min(100%, 420px);
		margin: 0 auto;
	}
	.result .label {
		margin: 0;
	}
	.answer {
		font-size: 2.5rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		margin: 0 0 1rem;
	}
	.standings {
		list-style: none;
		padding: 0;
		margin: 1rem 0;
		display: grid;
		gap: 0.5rem;
		text-align: left;
	}
	.standings li {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
	.place {
		width: 1.5rem;
		font-weight: 800;
		color: var(--ink-2);
	}
	.standings .name {
		flex: 1;
	}
	.row-btns {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}

	.friends {
		display: grid;
		gap: 0.75rem;
	}
	.friend {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem;
		border-width: 2px;
	}
	.friend.solved {
		border-color: var(--correct);
	}
	.friend.failed {
		border-color: var(--danger);
	}
	.who {
		flex: 1;
		min-width: 0;
		display: grid;
	}
	.status,
	.pts {
		font-size: 0.8rem;
		color: var(--ink-2);
	}
	.my-score {
		text-align: right;
		margin: 0;
	}

	@media (max-width: 800px) {
		.lobby,
		.game {
			grid-template-columns: 1fr;
		}
		/* On phones the friends row sits above the board and scrolls sideways. */
		.friends {
			order: -1;
			grid-auto-flow: column;
			grid-auto-columns: minmax(220px, 1fr);
			overflow-x: auto;
			padding-bottom: 0.25rem;
		}
		.my-score {
			display: none;
		}
	}
</style>
