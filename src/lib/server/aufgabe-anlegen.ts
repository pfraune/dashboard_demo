import { fail, type RequestEvent } from '@sveltejs/kit';
import { TITEL_FEHLT } from '#lib/regeln/aufgaben.ts';
import { faelligAm, istFaelligkeit } from '#lib/regeln/faelligkeit.ts';
import { speichereAufgabe } from './aufgaben.ts';
import { heute } from './uhr.ts';

/**
 * Formularaktion der Eingabezeile, gemeinsam für Heute und Aufgaben.
 * Der Browser schickt die Wahl und kein Datum, damit auch eine gestern geöffnete Seite den richtigen Tag trifft.
 */
export async function legeAufgabeAn({ request }: RequestEvent) {
	const daten = await request.formData();
	const titel = String(daten.get('titel') ?? '').trim();
	const wahl = daten.get('faellig');

	if (!titel) return fail(400, { meldung: TITEL_FEHLT });
	if (!istFaelligkeit(wahl)) return fail(400, { meldung: 'Unbekanntes Datum' });

	speichereAufgabe(titel, faelligAm(wahl, heute()));
}
