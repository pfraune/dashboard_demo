import { fail, type RequestEvent } from '@sveltejs/kit';
import { TITEL_FEHLT } from '#lib/regeln/eintrag.ts';
import { faelligAm, istFaelligkeit } from '#lib/regeln/faelligkeit.ts';
import { speichereAufgabe } from './aufgaben.ts';
import { textfelder } from './formulardaten.ts';
import { heute } from './uhr.ts';

/**
 * Formularaktion der Eingabezeile, gemeinsam für Heute und Aufgaben.
 * Der Browser schickt die Wahl und kein Datum, damit auch eine gestern geöffnete Seite den richtigen Tag trifft.
 */
export async function legeAufgabeAn({ request }: RequestEvent) {
	const text = await textfelder(request);
	const titel = text('titel');
	const wahl = text('faellig');

	if (!titel) return fail(400, { meldung: TITEL_FEHLT });
	if (!istFaelligkeit(wahl)) return fail(400, { meldung: 'Unbekanntes Datum' });

	speichereAufgabe(titel, faelligAm(wahl, heute()));
}
