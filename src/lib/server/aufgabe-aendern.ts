import { fail, type RequestEvent } from '@sveltejs/kit';
import { TITEL_FEHLT } from '#lib/regeln/aufgaben.ts';
import { istTag } from '#lib/regeln/datum.ts';
import { aendereAufgabe, istEndgueltigErledigt, loescheAufgabe } from './aufgaben.ts';

const endgueltigErledigt = () => fail(409, { meldung: 'Diese Aufgabe ist endgültig erledigt' });

/**
 * Formularaktion zum Ändern. Ein leeres Datum und eine leere Notiz werden entfernt.
 * Anders als die Eingabezeile schickt das Formular ein festes Datum, weil es dort zu sehen ist.
 */
export async function aendere({ request }: RequestEvent) {
	const daten = await request.formData();
	const text = (name: string) => String(daten.get(name) ?? '').trim();
	const id = Number(text('id'));
	const titel = text('titel');
	const faelligAm = text('faellig') || null;

	if (!titel) return fail(400, { meldung: TITEL_FEHLT });
	if (faelligAm !== null && !istTag(faelligAm)) return fail(400, { meldung: 'Unbekanntes Datum' });
	if (istEndgueltigErledigt(id)) return endgueltigErledigt();

	if (!aendereAufgabe(id, { titel, faelligAm, notiz: text('notiz') || null })) {
		return fail(404, { meldung: 'Diese Aufgabe gibt es nicht mehr' });
	}
}

export async function loesche({ request }: RequestEvent) {
	const id = Number((await request.formData()).get('id'));
	if (istEndgueltigErledigt(id)) return endgueltigErledigt();
	loescheAufgabe(id);
}
