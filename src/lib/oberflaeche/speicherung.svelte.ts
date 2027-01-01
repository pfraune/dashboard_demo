import type { SubmitFunction } from '$app/forms';
import { refreshAll } from '$app/navigation';
import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

const NICHT_GESPEICHERT = 'Nicht gespeichert, erneut versuchen';
const HOECHSTENS_WARTEN = 15_000;
const HINWEIS_DAUER = 5_000;
const ERNEUT_LADEN_NACH = 5_000;

type Formular = Parameters<SubmitFunction>[0];

interface Hinweis {
	text: string;
	/** Aufgabe, die „Rückgängig“ wieder öffnet */
	rueckgaengig?: number;
}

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
	/** Bleibt stehen, bis der nächste Versuch beginnt. */
	fehler = $state<string>();
	/** Verschwindet von selbst. */
	hinweis = $state<Hinweis>();
	/** Angetippte Kästchen, bis der neue Stand geladen ist. */
	#haken = new SvelteMap<number, Haken>();
	#ausblenden: ReturnType<typeof setTimeout> | undefined;
	#erneutLaden: ReturnType<typeof setTimeout> | undefined;
	#lauf = 0;

	constructor(fehler?: string) {
		this.fehler = fehler;
	}

	zeigeHinweis(hinweis: Hinweis) {
		clearTimeout(this.#ausblenden);
		this.hinweis = hinweis;
		this.#ausblenden = setTimeout(() => (this.hinweis = undefined), HINWEIS_DAUER);
	}

	zeigeFehler(text: string) {
		// „Rückgängig“ für eine andere Aufgabe bleibt daneben stehen.
		if (this.hinweis?.rueckgaengig === undefined) this.hinweis = undefined;
		this.fehler = text;
	}

	/** Gemeinsamer Ablauf nach dem Abschicken eines Formulars, Rückgabewert für `enhance`. */
	sende(
		{ controller }: Formular,
		{ gespeichert, gescheitert }: { gespeichert: () => void; gescheitert: () => void }
	): Awaited<ReturnType<SubmitFunction>> {
		this.fehler = undefined;
		this.hinweis = undefined;
		// Nach einem Abbruch ruft SvelteKit die Funktion unten nicht mehr auf.
		const abbruch = setTimeout(() => {
			controller.abort();
			gescheitert();
			this.zeigeFehler(NICHT_GESPEICHERT);
		}, HOECHSTENS_WARTEN);

		return async ({ result }) => {
			clearTimeout(abbruch);
			// Bewusst ohne `update`: Es ersetzt bei Fehlern die Seite samt Text und springt nach einem
			// Reiterwechsel zurück.
			if (result.type === 'success') {
				gespeichert();
			} else {
				gescheitert();
				const grund = result.type === 'failure' ? result.data?.meldung : undefined;
				this.zeigeFehler(grund ?? NICHT_GESPEICHERT);
				// Eine Ablehnung heißt meist, dass die Seite veraltet ist.
				if (result.type !== 'failure') return;
			}
			await this.aktualisiere();
		};
	}

	/** Zeigt das Kästchen sofort so, wie es angetippt wurde. */
	istErledigt(id: number, geladen: boolean): boolean {
		return this.#haken.get(id)?.erledigt ?? geladen;
	}

	hake(formular: Formular, id: number, erledigt: boolean): ReturnType<SubmitFunction> {
		if (this.#haken.get(id)?.gespeichert === false) {
			this.zeigeHinweis({ text: 'Wird noch gespeichert' });
			return formular.cancel();
		}
		const haken: Haken = { erledigt, gespeichert: false };
		this.#haken.set(id, haken);

		return this.sende(formular, {
			gespeichert: () => {
				haken.gespeichert = true;
				this.zeigeHinweis(
					erledigt ? { text: 'Erledigt', rueckgaengig: id } : { text: 'Wieder offen' }
				);
			},
			gescheitert: () => this.#haken.delete(id)
		});
	}

	/** Lädt den aktuellen Stand, ohne begonnene Eingaben zu verlieren. */
	async aktualisiere(): Promise<void> {
		clearTimeout(this.#erneutLaden);
		const lauf = ++this.#lauf;
		const gespeichert = [...this.#haken].filter(([, haken]) => haken.gespeichert);

		const erreichbar = await istErreichbar();
		if (lauf !== this.#lauf) return;
		if (!erreichbar) {
			if (document.visibilityState === 'visible') {
				this.#erneutLaden = setTimeout(() => this.aktualisiere(), ERNEUT_LADEN_NACH);
			}
			return;
		}

		await refreshAll();
		if (lauf !== this.#lauf) return;
		for (const [id, haken] of gespeichert) {
			if (this.#haken.get(id) === haken) this.#haken.delete(id);
		}
	}
}

export const [speicherung, setzeSpeicherung] = createContext<Speicherung>();
