import { ordneAufgaben } from '#lib/regeln/aufgaben.ts';
import { aktuelleAufgaben } from '#lib/server/aufgaben.ts';
import { heute } from '#lib/server/uhr.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ url }) => {
	// Der Zugriff auf den Pfad lässt SvelteKit auch beim Reiterwechsel neu laden. So passen Zahl und Tag zur Seite.
	void url.pathname;
	const tag = heute();
	return { heute: tag, ueberfaellig: ordneAufgaben(aktuelleAufgaben(), tag).ueberfaellig.length };
};
