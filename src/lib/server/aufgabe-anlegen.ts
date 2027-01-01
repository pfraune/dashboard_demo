import { fail, type RequestEvent } from '@sveltejs/kit';
import { tageSpaeter, type Tag } from '#lib/regeln/datum.ts';
import { speichereAufgabe } from './aufgaben.ts';
import { heute } from './uhr.ts';

// Der Browser schickt die Wahl und kein Datum, damit auch eine gestern geöffnete Seite den richtigen Tag trifft.
const faelligkeiten: Record<string, () => Tag | null> = {
	heute: () => heute(),
	morgen: () => tageSpaeter(heute(), 1),
	ohne: () => null
};

/** Formularaktion der Eingabezeile, gemeinsam für Heute und Aufgaben. */
export async function legeAufgabeAn({ request }: RequestEvent) {
	const daten = await request.formData();
	const titel = String(daten.get('titel') ?? '').trim();
	const wahl = String(daten.get('faellig'));

	if (!titel) return fail(400, { meldung: 'Bitte einen Titel eingeben' });
	if (!Object.hasOwn(faelligkeiten, wahl)) return fail(400, { meldung: 'Unbekanntes Datum' });

	speichereAufgabe(titel, faelligkeiten[wahl]());
}
