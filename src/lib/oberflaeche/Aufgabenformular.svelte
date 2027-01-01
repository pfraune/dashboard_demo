<script lang="ts">
	import { untrack } from 'svelte';
	import type { Aufgabe } from '#lib/regeln/aufgaben.ts';
	import type { Tag } from '#lib/regeln/datum.ts';
	import { TITEL_FEHLT } from '#lib/regeln/eintrag.ts';
	import { faelligAm, faelligkeiten, type Faelligkeit } from '#lib/regeln/faelligkeit.ts';
	import Formularrahmen from './Formularrahmen.svelte';

	interface Props {
		aufgabe: Aufgabe;
		heute: Tag;
		geschlossen: () => void;
	}

	let { aufgabe, heute, geschlossen }: Props = $props();
	const kennung = $props.id();

	// Ab dem Öffnen zählen nur noch die Eingaben.
	const vorher = untrack(() => aufgabe);
	let titel = $state(vorher.titel);
	let faellig = $state(vorher.faelligAm ?? '');
	let notiz = $state(vorher.notiz ?? '');
	let titelfeld = $state<HTMLInputElement>();

	const schnellwahl = $derived(
		(Object.keys(faelligkeiten) as Faelligkeit[]).map((wahl) => ({
			name: faelligkeiten[wahl],
			tag: faelligAm(wahl, heute) ?? ''
		}))
	);
</script>

<Formularrahmen
	kopf="Aufgabe ändern"
	pfad="/aufgaben"
	eintrag={vorher}
	erfolg="Gespeichert"
	pruefe={() => (titel.trim() ? undefined : { meldung: TITEL_FEHLT, feld: titelfeld })}
	aenderung={() => ({
		titel: titel.trim(),
		faelligAm: faellig || null,
		notiz: notiz.trim() || null
	})}
	{geschlossen}
>
	{#snippet eingaben({ sendet, wirdGesendet })}
		<label for="{kennung}-titel">Titel</label>
		<input
			id="{kennung}-titel"
			name="titel"
			autocomplete="off"
			readonly={sendet}
			bind:value={titel}
			bind:this={titelfeld}
		/>

		<label for="{kennung}-faellig">Fällig</label>
		<div class="schnellwahl">
			{#each schnellwahl as { name, tag } (name)}
				<button
					type="button"
					aria-pressed={faellig === tag}
					onclick={() => {
						if (!wirdGesendet()) faellig = tag;
					}}
				>
					{name}
				</button>
			{/each}
		</div>
		<input
			id="{kennung}-faellig"
			name="faellig"
			type="date"
			readonly={sendet}
			bind:value={faellig}
		/>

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
	.schnellwahl {
		display: flex;
		gap: 6px;
		margin-bottom: 8px;
	}

	.schnellwahl button {
		flex: 1;
		min-height: 44px;
		border: 1px solid var(--soft);
	}

	.schnellwahl [aria-pressed='true'] {
		background: var(--main);
		border-color: var(--main);
		color: #fff;
	}
</style>
