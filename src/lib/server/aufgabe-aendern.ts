import { fail, type RequestEvent } from '@sveltejs/kit';
import { TITEL_FEHLT } from '#lib/regeln/aufgaben.ts';
import { istTag } from '#lib/regeln/datum.ts';
import { aendereAufgabe } from './aufgaben.ts';

/** Formularaktion zum Ändern. Ein leeres Datum und eine leere Notiz werden entfernt. */
export async function aendere({ request }: RequestEvent) {
	const daten = await request.formData();
	const text = (name: string) => String(daten.get(name) ?? '').trim();
	const titel = text('titel');
	const faelligAm = text('faellig') || null;

	if (!titel) return fail(400, { meldung: TITEL_FEHLT });
	if (faelligAm !== null && !istTag(faelligAm)) return fail(400, { meldung: 'Unbekanntes Datum' });

	if (!aendereAufgabe({ id: Number(text('id')), titel, faelligAm, notiz: text('notiz') || null })) {
		return fail(404, { meldung: 'Diese Aufgabe gibt es nicht mehr' });
	}
}
