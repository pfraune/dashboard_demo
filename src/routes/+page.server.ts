import { ordneAufgaben } from '#lib/regeln/aufgaben.ts';
import { nachFaelligkeit } from '#lib/regeln/faelligkeit.ts';
import { ordneHausarbeiten } from '#lib/regeln/hausarbeiten.ts';
import { aufgabenAktionen } from '#lib/server/aufgabe-aktionen.ts';
import { aktuelleAufgaben } from '#lib/server/aufgaben.ts';
import { alleHausarbeiten } from '#lib/server/hausarbeiten.ts';
import { heute } from '#lib/server/uhr.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const tag = heute();
	const aufgaben = ordneAufgaben(aktuelleAufgaben(), tag);
	const hausarbeiten = ordneHausarbeiten(alleHausarbeiten(), tag);
	return {
		heute: tag,
		zuErledigen: nachFaelligkeit([...aufgaben.zuErledigen, ...hausarbeiten.jetztDran]),
		erledigt: [...aufgaben.erledigt, ...hausarbeiten.erledigt],
		morgen: [...aufgaben.morgen, ...hausarbeiten.morgen]
	};
};

export const actions: Actions = aufgabenAktionen;
