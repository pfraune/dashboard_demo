import { fail, type RequestEvent } from '@sveltejs/kit';
import { aendere } from './aufgabe-aendern.ts';
import { legeAufgabeAn } from './aufgabe-anlegen.ts';
import { hakeAufgabeAb, loescheAufgabe, oeffneAufgabe } from './aufgaben.ts';

const kennung = async (request: Request) => Number((await request.formData()).get('id'));

async function hakeAb({ request }: RequestEvent) {
	hakeAufgabeAb(await kennung(request));
}

async function oeffne({ request }: RequestEvent) {
	if (!oeffneAufgabe(await kennung(request))) {
		return fail(409, { meldung: 'Lässt sich nur am selben Tag wieder öffnen' });
	}
}

async function loesche({ request }: RequestEvent) {
	loescheAufgabe(await kennung(request));
}

/** Alle Formularaktionen für Aufgaben, gemeinsam für Heute und Aufgaben. */
export const aufgabenAktionen = {
	anlegen: legeAufgabeAn,
	abhaken: hakeAb,
	oeffnen: oeffne,
	aendern: aendere,
	loeschen: loesche
};
