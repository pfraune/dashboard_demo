import { fail, type RequestEvent } from '@sveltejs/kit';
import { aendere, loesche } from './aufgabe-aendern.ts';
import { legeAufgabeAn } from './aufgabe-anlegen.ts';
import { hakeAufgabeAb, oeffneAufgabe } from './aufgaben.ts';
import { textfelder } from './formulardaten.ts';

const kennung = async (request: Request) => Number((await textfelder(request))('id'));

async function hakeAb({ request }: RequestEvent) {
	hakeAufgabeAb(await kennung(request));
}

async function oeffne({ request }: RequestEvent) {
	if (!oeffneAufgabe(await kennung(request))) {
		return fail(409, { meldung: 'Lässt sich nur am selben Tag wieder öffnen' });
	}
}

/** Alle Formularaktionen für Aufgaben, gemeinsam für Heute und Aufgaben. */
export const aufgabenAktionen = {
	anlegen: legeAufgabeAn,
	abhaken: hakeAb,
	oeffnen: oeffne,
	aendern: aendere,
	loeschen: loesche
};
