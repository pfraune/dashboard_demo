<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { Snippet } from 'svelte';
	import type { Eintrag } from '#lib/regeln/eintrag.ts';
	import { speicherung, type Aenderung } from './speicherung.svelte.ts';

	interface Props {
		kopf: string;
		/** Reiter, dessen Aktionen `anlegen`, `aendern` und `loeschen` das Formular nutzt */
		pfad: '/aufgaben' | '/haushalt';
		/** Fehlt beim Anlegen */
		eintrag?: Eintrag;
		/** Meldung nach dem Speichern */
		erfolg: string;
		/** Nennt das erste Feld, das nicht stimmt */
		pruefe: () => { meldung: string; feld?: HTMLElement } | undefined;
		/** Was sich mit den jetzigen Eingaben am Eintrag ändert */
		aenderung: () => Partial<Eintrag>;
		geschlossen: () => void;
		eingaben: Snippet<[{ sendet: boolean; wirdGesendet: () => boolean }]>;
	}

	let { kopf, pfad, eintrag, erfolg, pruefe, aenderung, geschlossen, eingaben }: Props = $props();
	const kennung = $props.id();
	const stand = speicherung();

	let sendet = $state(false);
	let gescheitert = false;
	let loeschenGefragt = $state(false);
	let loeschenGesperrt = $state(false);
	let dialog: HTMLDialogElement;
	let ueberschrift: HTMLHeadingElement;

	/** Solange gesendet wird, ist offen, was gespeichert ist. Bis dahin lässt sich nichts anderes tun. */
	function wirdGesendet(): boolean {
		if (sendet) stand.zeigeFormularfehler('Wird noch gespeichert');
		return sendet;
	}

	function sende(
		formular: Parameters<SubmitFunction>[0],
		gemerkt: Aenderung,
		meldung: string,
		fehlertext?: string
	) {
		sendet = true;
		return stand.sende(formular, 'formular', {
			gespeichert: () => {
				sendet = false;
				if (eintrag) stand.merkeAenderung(eintrag, gemerkt);
				dialog.close();
				stand.zeigeHinweis({ text: meldung });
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
		const fehler = pruefe();
		if (fehler) {
			stand.zeigeFormularfehler(fehler.meldung);
			fehler.feld?.focus();
			return formular.cancel();
		}
		return sende(formular, aenderung(), erfolg);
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
		// Beim Ändern nicht in den Titel, sonst verdeckt die Tastatur das Formular.
		if (eintrag) ueberschrift.focus();
		else element.querySelector<HTMLElement>('input:not([type=hidden])')?.focus();
	}}
>
	<!-- novalidate, weil WebKit ein per „Ohne Datum“ geleertes Datumsfeld mitunter für unvollständig hält und dann nicht absendet. -->
	<form
		method="post"
		action="{pfad}?/{eintrag ? 'aendern' : 'anlegen'}"
		novalidate
		{@attach enhance(speichere)}
	>
		<h2 id="{kennung}-kopf" tabindex="-1" bind:this={ueberschrift}>{kopf}</h2>
		{#if eintrag}
			<input type="hidden" name="id" value={eintrag.id} />
		{/if}

		{@render eingaben({ sendet, wirdGesendet })}

		{#if stand.formularfehler}
			<p class="fehler" role="alert">{stand.formularfehler}</p>
		{/if}
		<div class="knoepfe">
			{#if eintrag}
				<!-- Gehört zum eigenen Formular unten, damit die Eingabetaste nie löscht. -->
				<button class="loeschen" form="{kennung}-loeschen" aria-disabled={loeschenGesperrt}>
					{loeschenGefragt ? 'Wirklich löschen?' : 'Löschen'}
				</button>
			{/if}
			<button type="button" onclick={brichAb}>Abbrechen</button>
			<button class="speichern">Speichern</button>
		</div>
	</form>
	{#if eintrag}
		<form
			id="{kennung}-loeschen"
			method="post"
			action="{pfad}?/loeschen"
			{@attach enhance(loesche)}
		>
			<input type="hidden" name="id" value={eintrag.id} />
		</form>
	{/if}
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

	/* Die Felder kommen aus dem jeweiligen Formular. */
	dialog :global {
		label {
			display: block;
			margin: 14px 0 5px;
			font-size: 15px;
			font-weight: 600;
		}

		input,
		select {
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

		button {
			min-width: max-content;
			min-height: 48px;
			padding: 0 8px;
			border: 0;
			border-radius: 12px;
			background: none;
			font-weight: 600;
		}
	}

	/* Wie die Meldungen über der Eingabezeile */
	.fehler {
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
