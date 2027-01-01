import { ordneAufgaben } from '#lib/regeln/aufgaben.ts';
import { ordneHausarbeiten } from '#lib/regeln/hausarbeiten.ts';
import { aktuelleAufgaben } from '#lib/server/aufgaben.ts';
import { alleHausarbeiten } from '#lib/server/hausarbeiten.ts';
import { heute } from '#lib/server/uhr.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ url }) => {
	// Der Zugriff auf den Pfad lässt SvelteKit auch beim Reiterwechsel neu laden. So passen Zahl und Tag zur Seite.
	void url.pathname;
	const tag = heute();
	return {
		heute: tag,
		ueberfaellig: {
			aufgaben: ordneAufgaben(aktuelleAufgaben(), tag).ueberfaellig.length,
			haushalt: ordneHausarbeiten(alleHausarbeiten(), tag).ueberfaellig.length
		}
	};
};
