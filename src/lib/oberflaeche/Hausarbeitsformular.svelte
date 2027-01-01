<script lang="ts">
	import { untrack } from 'svelte';
	import type { Tag } from '#lib/regeln/datum.ts';
	import {
		aendereHausarbeit,
		einheiten,
		fehlerIn,
		startVorschlag,
		type Hausarbeit,
		type Hausarbeitsangaben
	} from '#lib/regeln/hausarbeiten.ts';
	import Formularrahmen from './Formularrahmen.svelte';

	interface Props {
		/** Fehlt beim Anlegen */
		hausarbeit?: Hausarbeit;
		heute: Tag;
		geschlossen: () => void;
	}

	let { hausarbeit, heute, geschlossen }: Props = $props();
	const kennung = $props.id();

	// Ab dem Öffnen zählen nur noch die Eingaben.
	const vorher = untrack(() => hausarbeit);
	const rhythmus = vorher?.rhythmus ?? {
		start: untrack(() => heute),
		anzahl: 1,
		einheit: 'wochen' as const
	};
	let titel = $state(vorher?.titel ?? '');
	let anzahl = $state(String(rhythmus.anzahl));
	let einheit = $state(rhythmus.einheit);
	let gewaehlterStart = $state<Tag>();
	const start = $derived(
		gewaehlterStart ??
			(vorher
				? startVorschlag(vorher, { anzahl: Number(anzahl), einheit }, heute)
				: rhythmus.start)
	);
	let notiz = $state(vorher?.notiz ?? '');
	const felder: Partial<Record<'titel' | 'anzahl' | 'start', HTMLInputElement>> = {};

	const angaben = (): Hausarbeitsangaben => ({
		titel: titel.trim(),
		notiz: notiz.trim() || null,
		rhythmus: { start, anzahl: Number(anzahl), einheit }
	});

	function pruefe() {
		const fehler = fehlerIn(angaben());
		return fehler && { meldung: fehler.meldung, feld: felder[fehler.feld] };
	}
</script>

<Formularrahmen
	kopf={vorher ? 'Hausarbeit ändern' : 'Neue Hausarbeit'}
	pfad="/haushalt"
	eintrag={vorher}
	erfolg={vorher ? 'Gespeichert' : 'Hausarbeit angelegt'}
	{pruefe}
	aenderung={() => (vorher ? aendereHausarbeit(vorher, angaben()) : {})}
	{geschlossen}
>
	{#snippet eingaben({ sendet })}
		<label for="{kennung}-titel">Titel</label>
		<input
			id="{kennung}-titel"
			name="titel"
			autocomplete="off"
			readonly={sendet}
			bind:value={titel}
			bind:this={felder.titel}
		/>

		<label for="{kennung}-anzahl">Rhythmus</label>
		<div class="rhythmus">
			<span>alle</span>
			<input
				id="{kennung}-anzahl"
				name="anzahl"
				inputmode="numeric"
				autocomplete="off"
				readonly={sendet}
				bind:value={anzahl}
				bind:this={felder.anzahl}
			/>
			<div class="auswahl">
				<select name="einheit" aria-label="Einheit" disabled={sendet} bind:value={einheit}>
					{#each Object.entries(einheiten) as [wahl, name] (wahl)}
						<option value={wahl}>{name}</option>
					{/each}
				</select>
			</div>
		</div>

		<label for="{kennung}-start">Startdatum</label>
		<input
			id="{kennung}-start"
			name="start"
			type="date"
			aria-describedby="{kennung}-erklaerung"
			readonly={sendet}
			bind:value={() => start, (tag) => (gewaehlterStart = tag)}
			bind:this={felder.start}
		/>
		<p class="erklaerung" id="{kennung}-erklaerung">
			Die Tage stehen fest und verschieben sich nicht, wenn du später dran bist.
		</p>

		<label for="{kennung}-notiz">Notiz (freiwillig)</label>
		<input
			id="{kennung}-notiz"
			name="notiz"
			autocomplete="off"
			readonly={sendet}
			bind:value={notiz}
		/>
	{/snippet}
</Formularrahmen>

<style>
	.rhythmus {
		display: grid;
		grid-template-columns: auto 72px minmax(0, 1fr);
		gap: 8px;
		align-items: center;
	}

	.erklaerung {
		margin-top: 6px;
		font-size: 14px;
		color: var(--soft);
	}
</style>
