<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import AvatarBadge from '#lib/components/AvatarBadge.svelte';
	import AvatarPicker from '#lib/components/AvatarPicker.svelte';
	import Backdrop from '#lib/components/Backdrop.svelte';
	import Board from '#lib/components/Board.svelte';
	import Keyboard from '#lib/components/Keyboard.svelte';
	import FinalLeaderboard from '#lib/components/FinalLeaderboard.svelte';
	import RoundResults from '#lib/components/RoundResults.svelte';
	import WordCard from '#lib/components/WordCard.svelte';
	import LanguagePicker from '#lib/components/LanguagePicker.svelte';
	import MiniBoard from '#lib/components/MiniBoard.svelte';
	import {
		errorText,
		LANGUAGE_NAMES,
		setLanguage,
		t,
		ui,
		type MessageKey
	} from '#lib/i18n.svelte.ts';
	import { profile, saveProfile } from '#lib/profile.svelte.ts';
	import { shake as shakeEl } from '#lib/shake.ts';
	import { getSocket, request } from '#lib/socket.ts';
	import { formatTime } from '#lib/time.ts';
	import type {
		Ack,
		ErrorCode,
		Language,
		PlayerStatus,
		PublicPlayer,
		RoomState
	} from '#lib/types.ts';
	import type { Socket } from 'socket.io-client';

	const code: string = $derived((page.params.code ?? '').toUpperCase());

	let room: RoomState | null = $state<RoomState | null>(null);
	// Messages are kept as codes or keys so they switch language together with the page.
	let joinError: ErrorCode | null = $state<ErrorCode | null>(null);
	let needsProfile: boolean = $state(!profile.name.trim());
	let current: string = $state('');
	let toast: ErrorCode | null = $state<ErrorCode | null>(null);
	let shake: boolean = $state(false);
	let copied: boolean = $state(false);
	let copyFailed: boolean = $state(false);
	let nameError: MessageKey | null = $state<MessageKey | null>(null);
	let nameInput: HTMLInputElement | undefined = $state<HTMLInputElement | undefined>();
	// The big leaderboard opens on request once all rounds are played.
	let showFinal: boolean = $state(false);
	let hostError: ErrorCode | null = $state<ErrorCode | null>(null);

	// Stopwatch: the server sends how long the round has run; the browser counts on from there.
	let receivedAt: number = $state(0);
	let now: number = $state(0);
	$effect((): (() => void) => {
		if (room?.phase !== 'playing') return (): void => {};
		const id: ReturnType<typeof setInterval> = setInterval((): void => {
			now = performance.now();
		}, 250);
		return (): void => clearInterval(id);
	});
	const clockMs: number = $derived(
		room ? room.elapsedMs + (room.phase === 'playing' ? Math.max(0, now - receivedAt) : 0) : 0
	);

	const me: PublicPlayer | undefined = $derived(
		room?.players.find((p: PublicPlayer): boolean => p.id === room?.you)
	);
	const isHost: boolean = $derived(!!room && room.hostId === room.you);
	const others: PublicPlayer[] = $derived(
		room?.players.filter((p: PublicPlayer): boolean => p.id !== room?.you) ?? []
	);
	/** Your own time: frozen once you finish, otherwise the running clock. */
	const myTimeMs: number | null = $derived(
		me?.roundTimeMs ?? (room?.phase === 'playing' && me?.status === 'playing' ? clockMs : null)
	);
	const canType: boolean = $derived(room?.phase === 'playing' && me?.status === 'playing');
	const letterPattern: RegExp = $derived(
		room?.settings.language === 'de' ? /^[a-zäöü]$/ : /^[a-z]$/
	);

	// The page speaks the language the host picked for the words.
	$effect((): void => {
		if (room && room.settings.language !== ui.lang) setLanguage(room.settings.language);
	});

	async function join(): Promise<void> {
		joinError = null;
		const res: Ack = await request('room:join', { code, ...profile });
		if (!res.ok) joinError = res.error;
	}

	onMount((): (() => void) => {
		const socket: Socket = getSocket();
		const onState = (s: RoomState): void => {
			if (s.round !== room?.round || s.phase !== room?.phase) current = '';
			if (s.phase !== 'finished') showFinal = false;
			receivedAt = performance.now();
			now = receivedAt;
			room = s;
		};
		// Re-joins automatically after a dropped connection, e.g. a phone going to sleep.
		const onConnect = (): void => {
			if (!needsProfile) join();
		};
		socket.on('room:state', onState);
		socket.on('connect', onConnect);
		if (!needsProfile && socket.connected) join();
		return (): void => {
			socket.off('room:state', onState);
			socket.off('connect', onConnect);
			socket.emit('room:leave');
		};
	});

	function saveAndJoin(e: SubmitEvent): void {
		e.preventDefault();
		if (!profile.name.trim()) {
			nameError = 'nameMissing';
			shakeEl(nameInput);
			nameInput?.focus();
			return;
		}
		saveProfile();
		needsProfile = false;
		join();
	}

	function flash(message: ErrorCode): void {
		toast = message;
		shake = true;
		setTimeout((): void => {
			shake = false;
		}, 400);
		setTimeout((): void => {
			if (toast === message) toast = null;
		}, 1800);
	}

	async function submit(): Promise<void> {
		if ([...current].length !== 5) {
			flash('tooShort');
			return;
		}
		const res: Ack = await request('game:guess', { word: current });
		if (res.ok) current = '';
		else flash(res.error);
	}

	function onkey(key: string): void {
		if (!canType) return;
		if (key === 'Enter') submit();
		else if (key === 'Backspace') current = [...current].slice(0, -1).join('');
		else if (letterPattern.test(key) && [...current].length < 5) current += key;
	}

	function onkeydown(e: KeyboardEvent): void {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.target instanceof Element && e.target.closest('input, select, textarea')) return;
		onkey(e.key.length === 1 ? e.key.toLowerCase() : e.key);
	}

	/** Fires a host action; the new room state arrives through the socket. Errors are shown. */
	async function send(
		event: 'room:settings' | 'game:start' | 'game:next' | 'game:lobby',
		data?: unknown
	): Promise<void> {
		hostError = null;
		const res: Ack = await request(event, data);
		if (!res.ok) hostError = res.error;
	}

	function changeRounds(delta: number): void {
		if (room) void send('room:settings', { rounds: room.settings.rounds + delta });
	}

	async function copyLink(): Promise<void> {
		try {
			await navigator.clipboard.writeText(location.href);
			copied = true;
		} catch {
			copyFailed = true;
		}
		setTimeout((): void => {
			copied = false;
			copyFailed = false;
		}, 1500);
	}

	function leaveRoom(): void {
		// Leaving the page unmounts it, which tells the server through `room:leave`.
		goto(resolve('/'));
	}

	const statusText = (s: PlayerStatus, n: number, max: number, time: number | null): string =>
		s === 'solved'
			? t('solvedIn', { n, time: formatTime(time ?? 0) })
			: s === 'failed'
				? t('outOfGuesses')
				: n
					? t('guessOf', { n, total: max })
					: t('thinking');
</script>

<svelte:window {onkeydown} />

<Backdrop quiet={!!room && room.phase !== 'lobby' && !showFinal} />

<main>
	<header class="top">
		<a href={resolve('/')} class="logo display">Friend<span>le</span></a>
		<div class="top-actions">
			<button class="btn leave" onclick={leaveRoom} aria-label={t('leaveRoom')}>
				<span aria-hidden="true">←</span>
				<span class="leave-text">{t('leave')}</span>
			</button>
			<button class="btn room-code" onclick={copyLink} title={t('copyInvite')}>
				<span class="room-label">{t('room')}</span>
				<span class="room-id display">{code}</span>
				<span class="sr-only">{t('copyLink')}</span>
				<svg class="copy-icon" class:done={copied} viewBox="0 0 20 20" aria-hidden="true">
					{#if copied}
						<path d="M4.5 10.5l3.5 3.5 7.5-8" />
					{:else}
						<rect x="7" y="7" width="9" height="9" rx="2" />
						<path
							d="M13 4.5V4a1.5 1.5 0 0 0-1.5-1.5h-7A1.5 1.5 0 0 0 3 4v7a1.5 1.5 0 0 0 1.5 1.5H5"
						/>
					{/if}
				</svg>
			</button>
			<span class="sr-only" aria-live="polite">
				{copied ? t('linkCopied') : copyFailed ? t('copyFailed') : ''}
			</span>
		</div>
	</header>

	{#if needsProfile}
		<form class="card narrow" onsubmit={saveAndJoin}>
			<h2>{t('joinRoomTitle', { code })}</h2>
			<label class="label" for="name">{t('yourName')}</label>
			<input
				id="name"
				class="field"
				maxlength="20"
				aria-invalid={nameError ? 'true' : undefined}
				aria-describedby={nameError ? 'name-error' : undefined}
				bind:this={nameInput}
				bind:value={profile.name}
				oninput={(): void => {
					nameError = null;
				}}
				autocomplete="nickname"
			/>
			{#if nameError}<p class="error" id="name-error">{t(nameError)}</p>{/if}
			<div style="height: 1.7rem"></div>
			<AvatarPicker bind:avatar={profile.avatar} />
			<div style="height: 1.7rem"></div>
			<button class="btn primary" type="submit">{t('joinRoom')}</button>
		</form>
	{:else if joinError}
		<div class="card narrow">
			<h2>{t('cantJoin', { code })}</h2>
			<p class="error">{errorText(joinError)}</p>
			<button
				class="btn"
				onclick={(): void => {
					goto(resolve('/'));
				}}
			>
				{t('backToStart')}
			</button>
		</div>
	{:else if !room}
		<p class="muted center">{t('connecting')}</p>
	{:else if room.phase === 'lobby'}
		<section class="lobby">
			<div class="card">
				<h2>{t('players')} <span class="muted">{room.players.length}</span></h2>
				<ul class="players">
					{#each room.players as p (p.id)}
						<li>
							<AvatarBadge avatar={p.avatar} dim={!p.connected} />
							<span class="name">{p.name}</span>
							<span class="role">
								{[p.id === room.hostId ? t('host') : '', p.id === room.you ? t('you') : '']
									.filter(Boolean)
									.join(' · ')}
							</span>
						</li>
					{/each}
				</ul>
			</div>

			<div class="card">
				<h2>{t('gameSettings')}</h2>
				<label class="label" for="rounds">{t('rounds')}</label>
				<div class="stepper">
					<button
						class="btn"
						aria-label={t('fewerRounds')}
						disabled={!isHost || room.settings.rounds <= 1}
						onclick={(): void => changeRounds(-1)}
					>
						−
					</button>
					<output id="rounds" class="display">{room.settings.rounds}</output>
					<button
						class="btn"
						aria-label={t('moreRounds')}
						disabled={!isHost || room.settings.rounds >= 10}
						onclick={(): void => changeRounds(1)}
					>
						+
					</button>
				</div>
				<span class="label" id="lang-label">{t('language')}</span>
				<div class="lang">
					<LanguagePicker
						value={room.settings.language}
						labelledby="lang-label"
						disabled={!isHost}
						onchange={(language: Language): void => void send('room:settings', { language })}
					/>
				</div>
				{#if isHost}
					<button class="btn primary full" onclick={(): void => void send('game:start')}>
						{t('startGame')}
					</button>
				{:else}
					<p class="muted">{t('waitStart')}</p>
				{/if}
				<p class="hint">{t('scoringHint')}</p>
				{#if hostError}<p class="error" role="alert">{errorText(hostError)}</p>{/if}
			</div>
		</section>
	{:else if room.phase === 'finished' && showFinal}
		<FinalLeaderboard
			{room}
			{isHost}
			onplayagain={(): void => void send('game:start')}
			onsettings={(): void => void send('game:lobby')}
			onhome={leaveRoom}
			onback={(): void => {
				showFinal = false;
			}}
		/>
		{#if hostError}<p class="error center" role="alert">{errorText(hostError)}</p>{/if}
	{:else}
		<section class="game">
			<div class="play">
				<p class="round muted">
					{t('roundOf', { round: room.round, total: room.settings.rounds })} · {LANGUAGE_NAMES[
						room.settings.language
					]}
					{#if myTimeMs !== null}
						<span class="timer" role="timer" aria-label="{t('time')} {formatTime(myTimeMs)}">
							{formatTime(myTimeMs)}
						</span>
					{/if}
				</p>
				<div class="board-wrap">
					<Board
						guesses={room.guesses}
						current={canType ? current : ''}
						maxGuesses={room.maxGuesses}
						{shake}
					/>
					{#if toast}<div class="toast" role="status">{errorText(toast)}</div>{/if}
				</div>

				{#if room.phase === 'playing'}
					{#if me?.status === 'playing'}
						<Keyboard language={room.settings.language} guesses={room.guesses} {onkey} />
					{:else}
						<div class="card result">
							<p class="center done">
								{me?.status === 'solved' ? t('solvedWait') : t('failedWait')}
							</p>
							{#if room.answer}
								{#key room.answer}<WordCard answer={room.answer} />{/key}
							{/if}
						</div>
					{/if}
				{:else}
					<div class="card result">
						{#if room.answer}
							{#key room.answer}<WordCard answer={room.answer} />{/key}
						{/if}
						<div class="divider"></div>
						{#if room.phase === 'finished'}
							<button
								class="btn primary full"
								onclick={(): void => {
									showFinal = true;
									window.scrollTo({ top: 0 });
								}}
							>
								{t('showLeaderboard')}
							</button>
						{:else}
							<RoundResults players={room.players} />
							<div class="spacer"></div>
							{#if isHost}
								<button class="btn primary full" onclick={(): void => void send('game:next')}>
									{t('nextRound')}
								</button>
							{:else}
								<p class="muted">{t('waitNext')}</p>
							{/if}
						{/if}
						{#if hostError}<p class="error" role="alert">{errorText(hostError)}</p>{/if}
					</div>
				{/if}
			</div>

			<aside class="friends" aria-label={t('otherPlayers')}>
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
								{p.connected
									? statusText(p.status, p.rows.length, room.maxGuesses, p.roundTimeMs)
									: t('left')}
							</span>
							<span class="pts">{t('points', { n: p.score })}</span>
						</div>
						<MiniBoard rows={p.rows} maxGuesses={room.maxGuesses} />
					</div>
				{:else}
					<p class="muted">{t('solo', { code })}</p>
				{/each}
				{#if me}
					<p class="muted my-score">
						{t('yourScore')} <strong>{t('points', { n: me.score })}</strong>
					</p>
				{/if}
			</aside>
		</section>
	{/if}
</main>

<style>
	main {
		max-width: 104rem;
		margin: 0 auto;
		padding: 1.7rem 2.125rem 3.4rem;
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 2.125rem;
	}
	.logo {
		font-size: 2.975rem;
		font-weight: 800;
		color: var(--ink);
		text-decoration: none;
	}
	.logo span {
		color: var(--accent);
	}
	.top-actions {
		display: flex;
		align-items: center;
		gap: 0.85rem;
	}
	.leave {
		min-height: 4.4rem;
		padding: 0 1.53rem;
		font-size: 1.53rem;
	}
	/* Room code: one quiet pill, the code in the display face, a copy symbol at the end. */
	.room-code {
		min-height: 4.4rem;
		padding: 0 1.4rem 0 1.8rem;
		gap: 0.8rem;
	}
	.room-label {
		font-size: 1.53rem;
		font-weight: 500;
		color: var(--ink-2);
	}
	.room-id {
		font-size: 1.9rem;
		font-weight: 800;
		letter-spacing: 0.12em;
	}
	.copy-icon {
		width: 2rem;
		height: 2rem;
		fill: none;
		stroke: var(--ink-2);
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.copy-icon.done {
		stroke: var(--correct);
		stroke-width: 2.2;
	}
	.narrow {
		max-width: 52rem;
		margin: 3.4rem auto;
		display: grid;
		gap: 0.425rem;
	}
	.narrow h2 {
		margin-bottom: 1.275rem;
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
		gap: 2.125rem;
	}
	.lobby h2 {
		margin-bottom: 1.7rem;
	}
	.players {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 1.02rem;
	}
	.players li {
		display: flex;
		align-items: center;
		gap: 1.275rem;
	}
	.name {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.role {
		margin-left: auto;
		font-size: 1.4rem;
		color: var(--ink-2);
		white-space: nowrap;
	}
	.stepper {
		display: flex;
		align-items: center;
		gap: 1.7rem;
		margin-bottom: 2.125rem;
	}
	.stepper .btn {
		width: 4.8rem;
		padding: 0;
		font-size: 2.125rem;
	}
	.stepper output {
		font-size: 3.4rem;
		font-weight: 800;
		min-width: 2ch;
		text-align: center;
	}
	.hint {
		margin: 1.6rem 0 0;
		font-size: 1.4rem;
		color: var(--ink-2);
	}
	.lang {
		margin-bottom: 2.55rem;
	}
	.full {
		width: 100%;
	}

	/* Game */
	.game {
		display: grid;
		grid-template-columns: 1fr 30rem;
		gap: 2.55rem;
		align-items: start;
	}
	.play {
		display: grid;
		gap: 1.7rem;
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
		top: -0.85rem;
		left: 50%;
		transform: translateX(-50%);
		background: var(--ink);
		color: var(--bg);
		padding: 0.85rem 1.7rem;
		border-radius: 99.9rem;
		font-weight: 700;
		font-size: 1.53rem;
		white-space: nowrap;
	}
	.done {
		margin: 0;
		font-weight: 600;
	}
	.result {
		text-align: center;
		width: min(100%, 42rem);
		margin: 0 auto;
	}
	.result .done {
		margin-bottom: 1.2rem;
	}
	.divider {
		height: 0.1rem;
		background: var(--line);
		margin: 2rem 0;
	}
	.spacer {
		height: 1.6rem;
	}
	.timer {
		margin-left: 0.6rem;
		padding: 0.2rem 0.9rem;
		border-radius: 99.9rem;
		background: var(--surface-2);
		color: var(--ink);
		font-variant-numeric: tabular-nums;
	}

	.friends {
		display: grid;
		gap: 1.275rem;
	}
	.friend {
		display: flex;
		align-items: center;
		gap: 1.275rem;
		padding: 1.275rem;
		border-width: 0.2rem;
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
		font-size: 1.36rem;
		color: var(--ink-2);
	}
	.my-score {
		text-align: right;
		margin: 0;
	}

	@media (max-width: 50rem) {
		.lobby,
		.game {
			grid-template-columns: 1fr;
		}
		/* On phones the friends row sits above the board and scrolls sideways. */
		.friends {
			order: -1;
			grid-auto-flow: column;
			grid-auto-columns: minmax(22rem, 1fr);
			overflow-x: auto;
			padding-bottom: 0.425rem;
		}
		.my-score {
			display: none;
		}
	}
	/* Narrow phones: less side margin so the 11-key German rows keep keys at least 28 px wide. */
	@media (max-width: 26.25rem) {
		main {
			padding-inline: 0.85rem;
		}
		.logo {
			font-size: 2.38rem;
		}
		.room-code {
			padding-inline: 1.4rem 1.2rem;
		}
		.leave {
			width: 4.4rem;
			padding: 0;
		}
		.leave-text {
			display: none;
		}
	}
</style>
