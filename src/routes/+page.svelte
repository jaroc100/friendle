<script lang="ts">
	import { goto } from '$app/navigation';
	import AvatarPicker from '#lib/components/AvatarPicker.svelte';
	import { profile, saveProfile } from '#lib/profile.svelte';
	import { request } from '#lib/socket';

	let code = $state('');
	let error = $state('');
	let busy = $state(false);

	const nameOk = $derived(profile.name.trim().length > 0);

	async function create() {
		if (!nameOk) return (error = 'Pick a name first.');
		busy = true;
		saveProfile();
		const res = await request<{ code: string }>('room:create', { ...profile });
		busy = false;
		if (res.ok) goto(`/room/${res.code}`);
		else error = res.error;
	}

	function join(e: SubmitEvent) {
		e.preventDefault();
		if (!nameOk) return (error = 'Pick a name first.');
		const c = code.trim().toUpperCase();
		if (c.length !== 4) return (error = 'Room codes have 4 letters.');
		saveProfile();
		goto(`/room/${c}`);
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
			bind:value={profile.name}
		/>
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
				bind:value={code}
			/>
			<button class="btn" type="submit">Join</button>
		</form>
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
	.code {
		text-transform: uppercase;
		letter-spacing: 0.2em;
		font-family: var(--font-display);
		font-weight: 700;
		min-width: 0;
		border-radius: 999px;
		text-align: center;
	}
	@media (max-width: 420px) {
		.actions {
			grid-template-columns: 1fr;
		}
	}
</style>
