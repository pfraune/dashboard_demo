import { fail, type RequestEvent } from '@sveltejs/kit';
import { hakeAufgabeAb, oeffneAufgabe } from './aufgaben.ts';

const kennung = async (request: Request) => Number((await request.formData()).get('id'));

/** Formularaktionen des Kästchens, gemeinsam für Heute und Aufgaben. */
export async function hakeAb({ request }: RequestEvent) {
	hakeAufgabeAb(await kennung(request));
}

export async function oeffne({ request }: RequestEvent) {
	if (!oeffneAufgabe(await kennung(request))) {
		return fail(409, { meldung: 'Lässt sich nur am selben Tag wieder öffnen' });
	}
}
