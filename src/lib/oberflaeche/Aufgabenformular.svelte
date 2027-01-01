<script lang="ts" module>
	import { createContext } from 'svelte';
	import { TITEL_FEHLT, type Angaben, type Aufgabe } from '#lib/regeln/aufgaben.ts';

	/** Öffnet das Formular für eine Aufgabe. Es liegt im Rahmen, damit es jedes Neuladen der Listen übersteht. */
	export const [formularOeffner, setzeFormularOeffner] = createContext<(aufgabe: Aufgabe) => void>();
</script>

<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { untrack } from 'svelte';
	import { faelligAm, faelligkeiten, type Faelligkeit } from '#lib/regeln/faelligkeit.ts';
	import type { Tag } from '#lib/regeln/datum.ts';
	import { speicherung } from './speicherung.svelte.ts';

	interface Props {
		aufgabe: Aufgabe;
		heute: Tag;
		geschlossen: () => void;
	}

	let { aufgabe, heute, geschlossen }: Props = $props();
	const kennung = $props.id();
	const stand = speicherung();

	// Ab dem Öffnen zählen nur noch die Eingaben.
	const { id, ...vorher } = untrack(() => aufgabe);
	let titel = $state(vorher.titel);
	let faellig = $state(vorher.faelligAm ?? '');
	let notiz = $state(vorher.notiz ?? '');
	let sendet = $state(false);
	let gescheitert = false;
	let loeschenGefragt = $state(false);
	let loeschenGesperrt = $state(false);
	let dialog: HTMLDialogElement;
	let kopf: HTMLHeadingElement;
	let titelfeld: HTMLInputElement;

	const schnellwahl = $derived(
		(Object.keys(faelligkeiten) as Faelligkeit[]).map((wahl) => ({
			name: faelligkeiten[wahl],
			tag: faelligAm(wahl, heute) ?? ''
		}))
	);

	/** Solange gesendet wird, ist offen, was gespeichert ist. Bis dahin lässt sich nichts anderes tun. */
	function wirdGesendet(): boolean {
		if (sendet) stand.zeigeFormularfehler('Wird noch gespeichert');
		return sendet;
	}

	function sende(
		formular: Parameters<SubmitFunction>[0],
		aenderung: Angaben | 'geloescht',
		erfolg: string,
		fehlertext?: string
	) {
		sendet = true;
		return stand.sende(formular, 'formular', {
			gespeichert: () => {
				sendet = false;
				stand.merkeAenderung(id, aenderung);
				dialog.close();
				stand.zeigeHinweis({ text: erfolg });
			},
			gescheitert: () => {
				sendet = false;
				gescheitert = true;
			},
			fehlertext
		});
	}

	const speichere: SubmitFunction = (formular) => {
		if (wirdGesendet()) return formular.cancel();
		if (!titel.trim()) {
			stand.zeigeFormularfehler(TITEL_FEHLT);
			titelfeld.focus();
			return formular.cancel();
		}
		const angaben = {
			titel: titel.trim(),
			faelligAm: faellig || null,
			notiz: notiz.trim() || null
		};
		return sende(formular, angaben, 'Gespeichert');
	};

	const loesche: SubmitFunction = (formular) => {
		if (loeschenGesperrt || wirdGesendet()) return formular.cancel();
		if (!loeschenGefragt) {
			loeschenGefragt = true;
			// Ein Doppeltipp soll die Rückfrage nicht gleich mit beantworten.
			loeschenGesperrt = true;
			setTimeout(() => (loeschenGesperrt = false), 500);
			return formular.cancel();
		}
		return sende(formular, 'geloescht', 'Gelöscht', 'Nicht gelöscht, erneut versuchen');
	};

	function brichAb() {
		if (wirdGesendet()) return;
		dialog.close();
		// Vielleicht ging nur die Antwort verloren und es ist doch gespeichert.
		if (gescheitert) stand.aktualisiere();
	}
</script>

<dialog
	bind:this={dialog}
	aria-labelledby="{kennung}-kopf"
	oncancel={(ereignis) => {
		ereignis.preventDefault();
		brichAb();
	}}
	onclose={() => {
		// Manche Browser schließen nach wiederholtem Zurück trotzdem, ein Fehler bliebe dann ungesehen.
		if (sendet) return dialog.showModal();
		stand.vergissFormularfehler();
		geschlossen();
	}}
	{@attach (element) => {
		element.showModal();
		// Sonst springt der Fokus in den Titel und die Tastatur verdeckt das Formular.
		kopf.focus();
	}}
>
	<!-- novalidate, weil WebKit ein per „Ohne Datum“ geleertes Datumsfeld mitunter für unvollständig hält und dann nicht absendet. -->
	<form method="post" action="/aufgaben?/aendern" novalidate {@attach enhance(speichere)}>
		<h2 id="{kennung}-kopf" tabindex="-1" bind:this={kopf}>Aufgabe ändern</h2>
		<input type="hidden" name="id" value={id} />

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

		{#if stand.formularfehler}
			<p role="alert">{stand.formularfehler}</p>
		{/if}
		<div class="knoepfe">
			<!-- Gehört zum eigenen Formular unten, damit die Eingabetaste nie löscht. -->
			<button class="loeschen" form="{kennung}-loeschen" aria-disabled={loeschenGesperrt}>
				{loeschenGefragt ? 'Wirklich löschen?' : 'Löschen'}
			</button>
			<button type="button" onclick={brichAb}>Abbrechen</button>
			<button class="speichern">Speichern</button>
		</div>
	</form>
	<form
		id="{kennung}-loeschen"
		method="post"
		action="/aufgaben?/loeschen"
		{@attach enhance(loesche)}
	>
		<input type="hidden" name="id" value={id} />
	</form>
</dialog>

<style>
	dialog {
		width: 100%;
		max-width: 480px;
		max-height: 92%;
		margin: auto auto 0;
		padding: 20px 16px calc(20px + env(safe-area-inset-bottom, 0px));
		border: 0;
		border-radius: 22px 22px 0 0;
		background: var(--bg);
		color: var(--ink);
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		background: #0b0b2499;
	}

	h2 {
		padding: 0;
		font-size: 23px;
		outline: 0;
	}

	label {
		display: block;
		margin: 14px 0 5px;
		font-size: 15px;
		font-weight: 600;
	}

	input {
		display: block;
		width: 100%;
		height: 48px;
		padding: 0 12px;
		border: 1px solid var(--soft);
		border-radius: 12px;
		background: var(--bg);
	}

	/* Safari auf dem iPhone macht Datumsfelder sonst breiter als das Formular und zentriert den Text. */
	input[type='date'] {
		appearance: none;
	}

	input::-webkit-date-and-time-value {
		text-align: start;
	}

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

	/* Wie die Meldungen über der Eingabezeile */
	p {
		margin-top: 20px;
		padding: 12px 16px;
		border-radius: 14px;
		background: var(--ink);
		color: var(--bg);
	}

	/* Auf schmalen Geräten rutscht „Speichern“ neben „Wirklich löschen?“ in eine eigene Zeile. */
	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 20px;
	}

	button {
		min-width: max-content;
		min-height: 48px;
		padding: 0 8px;
		border: 0;
		border-radius: 12px;
		background: none;
		font-weight: 600;
	}

	.loeschen {
		color: var(--bad);
	}

	.speichern {
		flex: 1;
		padding: 0 14px;
		background: var(--main);
		color: #fff;
		font-weight: 700;
	}
</style>
