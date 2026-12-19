<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AvatarPicker from '#lib/components/AvatarPicker.svelte';
	import { profile, saveProfile } from '#lib/profile.svelte.ts';
	import { shake } from '#lib/shake.ts';
	import { request } from '#lib/socket.ts';
	import type { Ack } from '#lib/types.ts';

	let code: string = $state('');
	let nameError: string = $state('');
	let codeError: string = $state('');
	let error: string = $state('');
	let busy: boolean = $state(false);
	let nameInput: HTMLInputElement | undefined = $state<HTMLInputElement | undefined>();
	let codeInput: HTMLInputElement | undefined = $state<HTMLInputElement | undefined>();

	/** Marks the name field as invalid, shakes it and moves focus there. Returns false if empty. */
	function checkName(): boolean {
		if (profile.name.trim()) return true;
		nameError = 'Enter a name so your friends know who you are.';
		shake(nameInput);
		nameInput?.focus();
		return false;
	}

	async function create(): Promise<void> {
		error = '';
		if (!checkName()) return;
		busy = true;
		saveProfile();
		const res: Ack<{ code: string }> = await request<{ code: string }>('room:create', {
			...profile
		});
		busy = false;
		if (res.ok) goto(resolve('/room/[code]', { code: res.code }));
		else error = res.error;
	}

	function join(e: SubmitEvent): void {
		e.preventDefault();
		error = '';
		if (!checkName()) return;
		const c: string = code.trim().toUpperCase();
		if (!/^[A-Z]{4}$/.test(c)) {
			codeError = c ? 'Room codes have 4 letters.' : 'Enter the 4-letter room code.';
			shake(codeInput);
			codeInput?.focus();
			return;
		}
		saveProfile();
		goto(resolve('/room/[code]', { code: c }));
	}
</script>

<main>
	<header>
		<h1 class="logo">Friend<span>le</span></h1>
		<p>Guess the same word as your friends, and watch their boards fill up live.</p>
	</header>

	<section class="card">
		<label class="label" for="name">Your name</label>
		<input
			id="name"
			class="field"
			maxlength="20"
			autocomplete="nickname"
			placeholder="e.g. Sam"
			aria-invalid={nameError ? 'true' : undefined}
			aria-describedby={nameError ? 'name-error' : undefined}
			bind:this={nameInput}
			bind:value={profile.name}
			oninput={(): void => {
				nameError = '';
			}}
		/>
		{#if nameError}<p class="error" id="name-error">{nameError}</p>{/if}
		<div class="spacer"></div>
		<AvatarPicker bind:avatar={profile.avatar} />
	</section>

	<section class="actions">
		<button class="btn primary" disabled={busy} onclick={create}>Create Room</button>
		<form class="join" onsubmit={join}>
			<label class="sr-only" for="code">Room code</label>
			<input
				id="code"
				class="field code"
				maxlength="4"
				placeholder="CODE"
				autocapitalize="characters"
				autocomplete="off"
				aria-invalid={codeError ? 'true' : undefined}
				aria-describedby={codeError ? 'code-error' : undefined}
				bind:this={codeInput}
				bind:value={code}
				oninput={(): void => {
					codeError = '';
				}}
			/>
			<button class="btn" type="submit">Join</button>
		</form>
		{#if codeError}<p class="error code-error" id="code-error">{codeError}</p>{/if}
	</section>
	{#if error}<p class="error" role="alert">{error}</p>{/if}
</main>

<style>
	main {
		max-width: 520px;
		margin: 0 auto;
		padding: 3rem 1.25rem;
		display: grid;
		gap: 1.25rem;
	}
	.logo {
		font-size: clamp(3rem, 12vw, 4.5rem);
		font-weight: 800;
		line-height: 1;
	}
	.logo span {
		color: var(--accent);
	}
	header p {
		color: var(--ink-2);
		margin: 0.5rem 0 0;
	}
	.spacer {
		height: 1.25rem;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}
	.join {
		display: flex;
		gap: 0.5rem;
	}
	.code-error {
		grid-column: 2;
		margin: 0;
	}
	.code {
		text-transform: uppercase;
		letter-spacing: 0.2em;
		font-family: var(--font-display), sans-serif;
		font-weight: 700;
		min-width: 0;
		border-radius: 999px;
		text-align: center;
	}
	@media (max-width: 420px) {
		.actions {
			grid-template-columns: 1fr;
		}
		.code-error {
			grid-column: 1;
		}
	}
</style>
