<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { faelligkeiten, type Faelligkeit } from '#lib/regeln/faelligkeit.ts';

	interface Props {
		sichtbar: boolean;
	}

	let { sichtbar }: Props = $props();

	const NICHT_GESPEICHERT = 'Nicht gespeichert, erneut versuchen';
	const HOECHSTENS_WARTEN = 15_000;

	let titel = $state('');
	// Anfangs leer: Svelte übernimmt dann, was im Formular schon gewählt ist, sonst den ersten Eintrag „Heute“.
	let faellig = $state<Faelligkeit>();
	let meldung = $state<string>(page.form?.meldung ?? '');
	let sendet = false;
	let eingabe = $state<HTMLInputElement>();
	let ausblenden: ReturnType<typeof setTimeout> | undefined;

	function melde(text: string) {
		clearTimeout(ausblenden);
		meldung = text;
	}

	const sende: SubmitFunction = ({ cancel, controller }) => {
		if (sendet) {
			melde('Wird noch gespeichert');
			return cancel();
		}
		melde('');
		eingabe?.focus();
		if (!titel.trim()) {
			melde('Bitte einen Titel eingeben');
			return cancel();
		}

		sendet = true;
		const gesendet = titel;
		// Nach einem Abbruch ruft SvelteKit die Funktion unten nicht mehr auf.
		const abbruch = setTimeout(() => {
			controller.abort();
			sendet = false;
			melde(NICHT_GESPEICHERT);
		}, HOECHSTENS_WARTEN);

		return async ({ result }) => {
			clearTimeout(abbruch);
			sendet = false;
			// Bewusst ohne `update`: Es ersetzt bei Fehlern die Seite samt Text und springt nach einem
			// Reiterwechsel zurück.
			if (result.type !== 'success') {
				const grund = result.type === 'failure' ? result.data?.meldung : undefined;
				melde(grund ?? NICHT_GESPEICHERT);
				return;
			}
			if (titel === gesendet) titel = '';
			melde('Aufgabe angelegt');
			ausblenden = setTimeout(() => melde(''), 5000);
			await refreshAll();
		};
	};
</script>

<div class="zeile">
	<div class="meldung" role="status">{#if meldung}<p>{meldung}</p>{/if}</div>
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
</div>

<style>
	.zeile {
		position: relative;
	}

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

	.meldung {
		position: absolute;
		inset: auto 16px calc(100% + 12px);
		pointer-events: none;
	}

	.meldung p {
		padding: 12px 16px;
		border-radius: 14px;
		background: var(--ink);
		color: var(--bg);
	}
</style>
