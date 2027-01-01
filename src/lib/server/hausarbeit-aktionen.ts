import { fail, type RequestEvent } from '@sveltejs/kit';
import { fehlerIn, istEinheit, type Hausarbeitsangaben } from '#lib/regeln/hausarbeiten.ts';
import { kennung, textfelder } from './formulardaten.ts';
import {
	loescheHausarbeit,
	speichereAbhaken,
	speichereAenderung,
	speichereHausarbeit,
	speichereOeffnen
} from './hausarbeiten.ts';

const gibtEsNicht = () => fail(404, { meldung: 'Diese Hausarbeit gibt es nicht mehr' });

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
		return gibtEsNicht();
	}
}

/** Nennt den nächsten Fälligkeitstag. Eine gestern geöffnete Seite würde ihn falsch berechnen. */
async function hakeAb({ request }: RequestEvent) {
	const ergebnis = speichereAbhaken(await kennung(request));
	if (ergebnis === 'fehlt') return gibtEsNicht();
	if (ergebnis === 'nichtFaellig') return fail(409, { meldung: 'Noch nicht wieder fällig' });
	return { heute: ergebnis.erledigtBis, wiederAm: ergebnis.faelligAm };
}

async function oeffne({ request }: RequestEvent) {
	const ergebnis = speichereOeffnen(await kennung(request));
	if (ergebnis === 'fehlt') return gibtEsNicht();
	if (ergebnis === 'endgueltig') {
		return fail(409, { meldung: 'Lässt sich nur am selben Tag wieder öffnen' });
	}
}

async function loesche({ request }: RequestEvent) {
	loescheHausarbeit(await kennung(request));
}

/** Alle Formularaktionen für Hausarbeiten. */
export const hausarbeitenAktionen = {
	anlegen: legeAn,
	abhaken: hakeAb,
	oeffnen: oeffne,
	aendern: aendere,
	loeschen: loesche
};
