import { fail, type RequestEvent } from '@sveltejs/kit';
import { fehlerIn, istEinheit, type Hausarbeitsangaben } from '#lib/regeln/hausarbeiten.ts';
import { textfelder } from './formulardaten.ts';
import { loescheHausarbeit, speichereAenderung, speichereHausarbeit } from './hausarbeiten.ts';

/** Liest und prüft die Angaben. Eine Meldung statt der Angaben heißt, dass etwas nicht stimmt. */
function leseAngaben(text: (name: string) => string): Hausarbeitsangaben | string {
	const einheit = text('einheit');
	if (!istEinheit(einheit)) return 'Unbekannte Einheit';
	const angaben = {
		titel: text('titel'),
		notiz: text('notiz') || null,
		rhythmus: { start: text('start'), anzahl: Number(text('anzahl')), einheit }
	};
	return fehlerIn(angaben)?.meldung ?? angaben;
}

async function legeAn({ request }: RequestEvent) {
	const angaben = leseAngaben(await textfelder(request));
	if (typeof angaben === 'string') return fail(400, { meldung: angaben });
	speichereHausarbeit(angaben);
}

async function aendere({ request }: RequestEvent) {
	const text = await textfelder(request);
	const angaben = leseAngaben(text);
	if (typeof angaben === 'string') return fail(400, { meldung: angaben });
	if (!speichereAenderung(Number(text('id')), angaben)) {
		return fail(404, { meldung: 'Diese Hausarbeit gibt es nicht mehr' });
	}
}

async function loesche({ request }: RequestEvent) {
	loescheHausarbeit(Number((await textfelder(request))('id')));
}

/** Alle Formularaktionen für Hausarbeiten. */
export const hausarbeitenAktionen = { anlegen: legeAn, aendern: aendere, loeschen: loesche };
