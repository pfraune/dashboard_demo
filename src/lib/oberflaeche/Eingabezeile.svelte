<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { TITEL_FEHLT } from '#lib/regeln/aufgaben.ts';
	import { faelligkeiten, type Faelligkeit } from '#lib/regeln/faelligkeit.ts';
	import { speicherung } from './speicherung.svelte.ts';

	interface Props {
		sichtbar: boolean;
	}

	let { sichtbar }: Props = $props();
	const stand = speicherung();

	let titel = $state('');
	// Anfangs leer: Svelte übernimmt dann, was im Formular schon gewählt ist, sonst den ersten Eintrag „Heute“.
	let faellig = $state<Faelligkeit>();
	let sendet = false;
	let eingabe = $state<HTMLInputElement>();

	const sende: SubmitFunction = (formular) => {
		if (sendet) {
			stand.zeigeHinweis({ text: 'Wird noch gespeichert' });
			return formular.cancel();
		}
		eingabe?.focus();
		if (!titel.trim()) {
			stand.zeigeHinweis({ text: TITEL_FEHLT });
			return formular.cancel();
		}

		sendet = true;
		const gesendet = titel;
		return stand.sende(formular, 'neueAufgabe', {
			gespeichert: () => {
				sendet = false;
				if (titel === gesendet) titel = '';
				stand.zeigeHinweis({ text: 'Aufgabe angelegt' });
			},
			gescheitert: () => (sendet = false)
		});
	};
</script>

{#if sichtbar}
	<form method="post" action="?/anlegen" {@attach enhance(sende)}>
		<input
			name="titel"
			aria-label="Neue Aufgabe"
			placeholder="Neue Aufgabe"
			autocomplete="off"
			enterkeyhint="done"
			bind:value={titel}
			bind:this={eingabe}
		/>
		<div class="auswahl">
			<select name="faellig" aria-label="Fällig" bind:value={faellig}>
				{#each Object.entries(faelligkeiten) as [wahl, name] (wahl)}
					<option value={wahl}>{name}</option>
				{/each}
			</select>
		</div>
		<button aria-label="Hinzufügen">+</button>
	</form>
{/if}

<style>
	form {
		display: flex;
		gap: 8px;
		padding: 10px 16px;
		background: var(--card);
		border-top: 1px solid var(--line);
	}

	input,
	select {
		height: 48px;
		padding: 0 12px;
		border: 1px solid var(--soft);
		border-radius: 12px;
		background: var(--bg);
	}

	.auswahl {
		position: relative;
		flex: none;
		width: 136px;
	}

	select {
		width: 100%;
		padding-right: 28px;
		appearance: none;
	}

	.auswahl::after {
		content: '';
		position: absolute;
		top: 19px;
		right: 14px;
		width: 8px;
		height: 8px;
		border: solid var(--soft);
		border-width: 0 2px 2px 0;
		transform: rotate(45deg);
		pointer-events: none;
	}

	input {
		flex: 1;
	}

	::placeholder {
		color: var(--soft);
		opacity: 1;
	}

	button {
		flex: none;
		width: 48px;
		height: 48px;
		padding: 0;
		border: 0;
		border-radius: 12px;
		background: var(--main);
		color: #fff;
		font-size: 26px;
		font-weight: 700;
	}
</style>
