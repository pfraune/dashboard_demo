import type { SubmitFunction } from '$app/forms';
import { refreshAll } from '$app/navigation';
import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { Tag } from '#lib/regeln/datum.ts';
import type { Eintrag } from '#lib/regeln/eintrag.ts';
import { mitHaken } from '#lib/regeln/haken.ts';
import { datumAus } from './datumstext.ts';

const NICHT_GESPEICHERT = 'Nicht gespeichert, erneut versuchen';
const HOECHSTENS_WARTEN = 15_000;
const HINWEIS_DAUER = 5_000;
const ERNEUT_LADEN_NACH = 5_000;

type Formular = Parameters<SubmitFunction>[0];

type Kennung = Pick<Eintrag, 'art' | 'id'>;

interface Hinweis {
	text: string;
	/** Eintrag, den „Rückgängig“ wieder öffnet */
	rueckgaengig?: Kennung;
}

interface Fehler {
	text: string;
	seit: number;
}

type Schluessel = `${Eintrag['art']}-${number}`;

/** Was gespeichert wird: eine neue Aufgabe, das offene Formular oder das Kästchen eines Eintrags */
type Gegenstand = 'neueAufgabe' | 'formular' | Schluessel;

/** Was im Formular gespeichert wurde */
export type Aenderung = Partial<Eintrag> | 'geloescht';

/** Aufgaben und Hausarbeiten zählen ihre Kennungen getrennt. */
const schluessel = ({ art, id }: Kennung): Schluessel => `${art}-${id}`;

/** Bei Hausarbeiten nennt die Anwendung den Tag, an dem sie wieder anstehen. */
const erledigtText = (daten?: { heute?: Tag | null; wiederAm?: Tag }) =>
	daten?.heute && daten.wiederAm
		? `Erledigt, wieder ${datumAus(daten.wiederAm, daten.heute)}`
		: 'Erledigt';

interface Haken {
	erledigt: boolean;
	gespeichert: boolean;
}

/**
 * Schlägt das Laden fehl, ruft SvelteKit die ganze Seite neu auf und begonnene Eingaben wären weg.
 * Deshalb erst nachsehen, ob die Anwendung antwortet.
 */
async function istErreichbar(): Promise<boolean> {
	try {
		const antwort = await fetch(location.href, {
			method: 'HEAD',
			cache: 'no-store',
			signal: AbortSignal.timeout(HOECHSTENS_WARTEN)
		});
		return antwort.ok;
	} catch {
		return false;
	}
}

/** Speichern, Meldungen und Aktualisieren, gemeinsam für alle Reiter. */
export class Speicherung {
	/** Bleiben stehen, bis derselbe Gegenstand erneut gespeichert wird oder später etwas anderes. */
	#fehler = new SvelteMap<Gegenstand, Fehler>();
	/** Verschwindet von selbst. */
	hinweis = $state<Hinweis>();
	/** Angetippte Kästchen, bis der neue Stand geladen ist. */
	#haken = new SvelteMap<Schluessel, Haken>();
	/** Im Formular Gespeichertes, bis der neue Stand geladen ist. */
	#aenderungen = new SvelteMap<Schluessel, Aenderung>();
	#ausblenden: ReturnType<typeof setTimeout> | undefined;
	#erneutLaden: ReturnType<typeof setTimeout> | undefined;
	#lauf = 0;

	constructor(fehler?: string) {
		if (fehler) this.#fehler.set('neueAufgabe', { text: fehler, seit: Date.now() });
	}

	/** Jeder Text nur einmal, auch wenn mehreres gescheitert ist. */
	get fehler(): string[] {
		const sichtbar = [...this.#fehler].filter(([gegenstand]) => gegenstand !== 'formular');
		return [...new Set(sichtbar.map(([, { text }]) => text))];
	}

	/** Steht im Formular selbst, weil es die übrigen Meldungen verdeckt. */
	get formularfehler(): string | undefined {
		return this.#fehler.get('formular')?.text;
	}

	zeigeFormularfehler(text: string) {
		this.#zeigeFehler('formular', text);
	}

	vergissFormularfehler() {
		this.#fehler.delete('formular');
	}

	zeigeHinweis(hinweis: Hinweis) {
		clearTimeout(this.#ausblenden);
		this.hinweis = hinweis;
		this.#ausblenden = setTimeout(() => (this.hinweis = undefined), HINWEIS_DAUER);
	}

	#zeigeFehler(gegenstand: Gegenstand, text: string) {
		// „Rückgängig“ für einen anderen Eintrag bleibt daneben stehen.
		if (this.hinweis?.rueckgaengig === undefined) this.hinweis = undefined;
		this.#fehler.set(gegenstand, { text, seit: Date.now() });
	}

	/** Ein eben erst erschienener Fehler soll nicht ungesehen verschwinden, nur weil schon das Nächste angetippt ist. */
	#raeumeFehlerAuf(gegenstand: Gegenstand) {
		for (const [anderer, { seit }] of [...this.#fehler]) {
			// Das Formular verdeckt die übrigen Meldungen, sie waren also vielleicht nie zu sehen.
			const gesehen = gegenstand !== 'formular' && Date.now() - seit >= HINWEIS_DAUER;
			if (anderer === gegenstand || gesehen) this.#fehler.delete(anderer);
		}
	}

	/**
	 * Gemeinsamer Ablauf nach dem Abschicken eines Formulars, Rückgabewert für `enhance`.
	 * `fehlertext` erscheint, wenn die Anwendung keinen eigenen Grund nennt.
	 */
	sende(
		{ controller }: Formular,
		gegenstand: Gegenstand,
		{
			gespeichert,
			gescheitert,
			fehlertext = NICHT_GESPEICHERT
		}: {
			gespeichert: (daten?: Record<string, unknown>) => void;
			gescheitert: () => void;
			fehlertext?: string;
		}
	): Awaited<ReturnType<SubmitFunction>> {
		this.#raeumeFehlerAuf(gegenstand);
		this.hinweis = undefined;
		// Nach einem Abbruch ruft SvelteKit die Funktion unten nicht mehr auf.
		const abbruch = setTimeout(() => {
			controller.abort();
			gescheitert();
			this.#zeigeFehler(gegenstand, fehlertext);
		}, HOECHSTENS_WARTEN);

		return async ({ result }) => {
			clearTimeout(abbruch);
			// Bewusst ohne `update`: Es ersetzt bei Fehlern die Seite samt Text und springt nach einem
			// Reiterwechsel zurück.
			if (result.type === 'success') {
				gespeichert(result.data);
			} else {
				gescheitert();
				const grund = result.type === 'failure' ? result.data?.meldung : undefined;
				this.#zeigeFehler(gegenstand, grund ?? fehlertext);
				// Eine Ablehnung heißt meist, dass die Seite veraltet ist.
				if (result.type !== 'failure') return;
			}
			await this.aktualisiere();
		};
	}

	merkeAenderung(eintrag: Eintrag, aenderung: Aenderung) {
		this.#aenderungen.set(schluessel(eintrag), aenderung);
	}

	/**
	 * Die geladenen Einträge mit allem, was seitdem gespeichert wurde. Sonst öffnet das Formular einen alten Stand.
	 * Kästchen stehen sofort so, wie sie angetippt wurden.
	 */
	mitAenderungen(geladen: Eintrag[], heute: Tag): Eintrag[] {
		return geladen.flatMap((eintrag) => {
			const aenderung = this.#aenderungen.get(schluessel(eintrag));
			if (aenderung === 'geloescht') return [];
			const geaendert = { ...eintrag, ...aenderung } as Eintrag;
			const haken = this.#haken.get(schluessel(eintrag));
			return [haken ? mitHaken(geaendert, haken.erledigt, heute) : geaendert];
		});
	}

	/** Meldet, wenn noch offen ist, ob das zuletzt angetippte Kästchen so bleibt. */
	kaestchenWirdGespeichert(eintrag: Kennung): boolean {
		const offen = this.#haken.get(schluessel(eintrag))?.gespeichert === false;
		if (offen) this.zeigeHinweis({ text: 'Wird noch gespeichert' });
		return offen;
	}

	hake(
		formular: Formular,
		{ art, id }: Kennung,
		erledigt: boolean
	): ReturnType<SubmitFunction> {
		const eintrag = { art, id };
		const gegenstand = schluessel(eintrag);
		if (this.kaestchenWirdGespeichert(eintrag)) return formular.cancel();
		const vorher = this.#haken.get(gegenstand);
		const haken: Haken = { erledigt, gespeichert: false };
		this.#haken.set(gegenstand, haken);

		return this.sende(formular, gegenstand, {
			gespeichert: (daten) => {
				haken.gespeichert = true;
				this.zeigeHinweis(
					erledigt
						? { text: erledigtText(daten), rueckgaengig: eintrag }
						: { text: 'Wieder offen' }
				);
			},
			gescheitert: () => {
				if (vorher) this.#haken.set(gegenstand, vorher);
				else this.#haken.delete(gegenstand);
			}
		});
	}

	/** Lädt den aktuellen Stand, ohne begonnene Eingaben zu verlieren. */
	async aktualisiere(): Promise<void> {
		clearTimeout(this.#erneutLaden);
		const lauf = ++this.#lauf;
		const gespeichert = [...this.#haken].filter(([, haken]) => haken.gespeichert);
		const aenderungen = [...this.#aenderungen];

		const erreichbar = await istErreichbar();
		if (lauf !== this.#lauf) return;
		if (!erreichbar) {
			if (document.visibilityState === 'visible') {
				this.#erneutLaden = setTimeout(() => this.aktualisiere(), ERNEUT_LADEN_NACH);
			}
			return;
		}

		const pfad = location.pathname;
		await refreshAll();
		if (lauf !== this.#lauf) return;
		// Bei einem Reiterwechsel währenddessen verwirft SvelteKit das Ergebnis.
		if (location.pathname !== pfad) return this.aktualisiere();
		for (const [id, haken] of gespeichert) {
			if (this.#haken.get(id) === haken) this.#haken.delete(id);
		}
		for (const [eintrag, aenderung] of aenderungen) {
			if (this.#aenderungen.get(eintrag) === aenderung) this.#aenderungen.delete(eintrag);
		}
	}
}

export const [speicherung, setzeSpeicherung] = createContext<Speicherung>();
