<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import AvatarPicker from '#lib/components/AvatarPicker.svelte';
	import Backdrop from '#lib/components/Backdrop.svelte';
	import LanguagePicker from '#lib/components/LanguagePicker.svelte';
	import { errorText, setLanguage, t, ui, type MessageKey } from '#lib/i18n.svelte.ts';
	import { profile, saveProfile } from '#lib/profile.svelte.ts';
	import { shake } from '#lib/shake.ts';
	import { request } from '#lib/socket.ts';
	import type { Ack, ErrorCode } from '#lib/types.ts';

	let code: string = $state('');
	// Messages are kept as keys so they switch language together with the page.
	let nameError: MessageKey | null = $state<MessageKey | null>(null);
	let codeError: MessageKey | null = $state<MessageKey | null>(null);
	let error: ErrorCode | null = $state<ErrorCode | null>(null);
	let busy: boolean = $state(false);
	let nameInput: HTMLInputElement | undefined = $state<HTMLInputElement | undefined>();
	let codeInput: HTMLInputElement | undefined = $state<HTMLInputElement | undefined>();

	/** Marks the name field as invalid, shakes it and moves focus there. Returns false if empty. */
	function checkName(): boolean {
		if (profile.name.trim()) return true;
		nameError = 'nameMissing';
		shake(nameInput);
		nameInput?.focus();
		return false;
	}

	async function create(): Promise<void> {
		error = null;
		if (!checkName()) return;
		busy = true;
		saveProfile();
		const res: Ack<{ code: string }> = await request<{ code: string }>('room:create', {
			...profile,
			language: ui.lang
		});
		busy = false;
		if (res.ok) goto(resolve('/room/[code]', { code: res.code }));
		else error = res.error;
	}

	function join(e: SubmitEvent): void {
		e.preventDefault();
		error = null;
		if (!checkName()) return;
		const c: string = code.trim().toUpperCase();
		if (!/^[A-Z]{4}$/.test(c)) {
			codeError = c ? 'codeLength' : 'codeMissing';
			shake(codeInput);
			codeInput?.focus();
			return;
		}
		saveProfile();
		goto(resolve('/room/[code]', { code: c }));
	}
</script>

<Backdrop />

<main>
	<header>
		<h1 class="logo">Friend<span>le</span></h1>
	</header>

	<section class="card">
		<label class="label" for="name">{t('yourName')}</label>
		<input
			id="name"
			class="field"
			maxlength="20"
			autocomplete="nickname"
			placeholder={t('namePlaceholder')}
			aria-invalid={nameError ? 'true' : undefined}
			aria-describedby={nameError ? 'name-error' : undefined}
			bind:this={nameInput}
			bind:value={profile.name}
			oninput={(): void => {
				nameError = null;
			}}
		/>
		{#if nameError}<p class="error" id="name-error">{t(nameError)}</p>{/if}
		<div class="spacer"></div>
		<AvatarPicker bind:avatar={profile.avatar} />
		<div class="spacer"></div>
		<span class="label" id="lang-label">{t('wordLanguage')}</span>
		<LanguagePicker value={ui.lang} labelledby="lang-label" onchange={setLanguage} />

		<div class="actions">
			<button class="btn primary" disabled={busy} onclick={create}>{t('createRoom')}</button>
			<form class="join" onsubmit={join}>
				<label class="sr-only" for="code">{t('roomCode')}</label>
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
						codeError = null;
					}}
				/>
				<button class="btn" type="submit">{t('join')}</button>
			</form>
			{#if codeError}<p class="error code-error" id="code-error">{t(codeError)}</p>{/if}
		</div>
		{#if error}<p class="error" role="alert">{errorText(error)}</p>{/if}
	</section>
</main>

<style>
	main {
		max-width: 54rem;
		margin: 0 auto;
		padding: 6.4rem 2.125rem 5.1rem;
		display: grid;
		gap: 2.8rem;
	}
	.logo {
		font-size: clamp(5.6rem, 13vw, 9.6rem);
		font-weight: 800;
		line-height: 0.9;
		letter-spacing: -0.045em;
	}
	.logo span {
		color: var(--accent);
	}
	.card {
		padding: 3rem;
	}
	.spacer {
		height: 2.4rem;
	}
	.actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1.2rem;
		margin-top: 3rem;
		padding-top: 2.4rem;
		border-top: 0.1rem solid var(--line);
	}
	.join {
		display: flex;
		gap: 0.85rem;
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
		border-radius: 99.9rem;
		text-align: center;
	}
	@media (max-width: 30rem) {
		main {
			padding-top: 4rem;
		}
		.card {
			padding: 2.2rem;
		}
		.actions {
			grid-template-columns: 1fr;
		}
		.code-error {
			grid-column: 1;
		}
	}
</style>
