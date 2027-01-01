import { ordneAufgaben } from '#lib/regeln/aufgaben.ts';
import { hakeAb, oeffne } from '#lib/server/aufgabe-abhaken.ts';
import { legeAufgabeAn } from '#lib/server/aufgabe-anlegen.ts';
import { aktuelleAufgaben } from '#lib/server/aufgaben.ts';
import { heute } from '#lib/server/uhr.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const tag = heute();
	const { mitDatum, ohneDatum, erledigt } = ordneAufgaben(aktuelleAufgaben(), tag);
	return { heute: tag, mitDatum, ohneDatum, erledigt };
};

export const actions: Actions = { anlegen: legeAufgabeAn, abhaken: hakeAb, oeffnen: oeffne };
