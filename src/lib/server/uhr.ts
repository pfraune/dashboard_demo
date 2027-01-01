import { readFileSync } from 'node:fs';
import { tagInBerlin, type Tag } from '#lib/regeln/datum.ts';

/**
 * Die einzige Stelle, an der die Anwendung nach der Zeit fragt.
 * Steht in DASHBOARD_UHR_DATEI ein Dateiname, gilt der Zeitpunkt aus dieser Datei. So stellen Tests die Uhr
 * auch im laufenden Betrieb.
 */
export function jetzt(): Date {
	const datei = process.env.DASHBOARD_UHR_DATEI;
	if (!datei) return new Date();

	const inhalt = readFileSync(datei, 'utf8').trim();
	const zeitpunkt = new Date(inhalt);
	if (Number.isNaN(zeitpunkt.getTime())) {
		throw new Error(`Kein gültiger Zeitpunkt in ${datei}: „${inhalt}“`);
	}
	return zeitpunkt;
}

export function heute(): Tag {
	return tagInBerlin(jetzt());
}
