<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import type { SubmitFunction } from '$app/forms';

	let titel = $state('');
	let faellig = $state('heute');
	let meldung = $state<string>(page.form?.meldung ?? '');
	let sendet = false;
	let eingabe: HTMLInputElement;
	let ausblenden: ReturnType<typeof setTimeout> | undefined;

	function melde(text: string) {
		clearTimeout(ausblenden);
		meldung = text;
	}

	const sende: SubmitFunction = ({ cancel }) => {
		if (sendet) return cancel();
		melde('');
		eingabe.focus();
		if (!titel.trim()) {
			melde('Bitte einen Titel eingeben');
			return cancel();
		}

		sendet = true;
		const gesendet = titel;
		return async ({ result, update }) => {
			sendet = false;
			if (result.type !== 'success') {
				// Ohne `update`, denn das würde bei einem Fehler die Seite samt Text ersetzen.
				const grund = result.type === 'failure' ? result.data?.meldung : undefined;
				melde(grund ?? 'Nicht gespeichert, erneut versuchen');
				return;
			}
			if (titel === gesendet) titel = '';
			melde('Aufgabe angelegt');
			ausblenden = setTimeout(() => melde(''), 5000);
			await update({ reset: false });
		};
	};
</script>

<form method="post" action="?/anlegen" {@attach enhance(sende)}>
	<div class="meldung" role="status">{#if meldung}<p>{meldung}</p>{/if}</div>
	<input
		name="titel"
		aria-label="Neue Aufgabe"
		placeholder="Neue Aufgabe"
		autocomplete="off"
		enterkeyhint="done"
		bind:value={titel}
		bind:this={eingabe}
	/>
	<select name="faellig" aria-label="Fällig" bind:value={faellig}>
		<option value="heute">Heute</option>
		<option value="morgen">Morgen</option>
		<option value="ohne">Ohne Datum</option>
	</select>
	<button aria-label="Hinzufügen">+</button>
</form>

<style>
	form {
		position: relative;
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

	input {
		flex: 1;
	}

	::placeholder {
		color: var(--soft);
		opacity: 1;
	}

	select {
		flex: none;
		width: 136px;
		padding-right: 28px;
		appearance: none;
		/* Pfeil aus zwei Dreiecken, damit er die Farbe des Designs übernimmt */
		background:
			linear-gradient(45deg, transparent 50%, var(--soft) 50%) right 17px center / 6px 6px no-repeat,
			linear-gradient(-45deg, transparent 50%, var(--soft) 50%) right 11px center / 6px 6px no-repeat,
			var(--bg);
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
