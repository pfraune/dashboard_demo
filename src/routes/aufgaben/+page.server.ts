import { ordneAufgaben } from '#lib/regeln/aufgaben.ts';
import { legeAufgabeAn } from '#lib/server/aufgabe-anlegen.ts';
import { offeneAufgaben } from '#lib/server/aufgaben.ts';
import { heute } from '#lib/server/uhr.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const tag = heute();
	const { mitDatum, ohneDatum } = ordneAufgaben(offeneAufgaben(), tag);
	return { heute: tag, mitDatum, ohneDatum };
};

export const actions: Actions = { anlegen: legeAufgabeAn };
