import { ordneHausarbeiten } from '#lib/regeln/hausarbeiten.ts';
import { hausarbeitenAktionen } from '#lib/server/hausarbeit-aktionen.ts';
import { alleHausarbeiten } from '#lib/server/hausarbeiten.ts';
import { heute } from '#lib/server/uhr.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const tag = heute();
	const { jetztDran, erledigt, spaeter } = ordneHausarbeiten(alleHausarbeiten(), tag);
	return { heute: tag, jetztDran: [...jetztDran, ...erledigt], spaeter };
};

export const actions: Actions = hausarbeitenAktionen;
