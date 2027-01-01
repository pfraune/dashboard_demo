import { laesstSichOeffnen } from '#lib/regeln/aufgaben.ts';
import { tagInBerlin, tageSpaeter, type Tag } from '#lib/regeln/datum.ts';
import { datenbank } from './datenbank.ts';
import { heute, jetzt } from './uhr.ts';

export interface Aufgabe {
	id: number;
	titel: string;
	faelligAm: Tag | null;
	/** Tag des Abhakens, leer bei offenen Aufgaben */
	erledigtAm: Tag | null;
}

const tagDesAbhakens = (zeitpunkt: string | null): Tag | null =>
	zeitpunkt === null ? null : tagInBerlin(new Date(zeitpunkt));

/** Alle offenen und die zuletzt erledigten Aufgaben. Welche davon zu sehen sind, entscheiden die Regeln. */
export function aktuelleAufgaben(): Aufgabe[] {
	// Gespeichert ist UTC, der deutsche Tag beginnt dort schon am Vortag.
	const vortag = tageSpaeter(heute(), -1);
	return datenbank()
		.prepare<[Tag], Aufgabe>(
			`SELECT id, titel, faellig_am AS faelligAm, erledigt_am AS erledigtAm FROM aufgabe
			WHERE erledigt_am IS NULL OR erledigt_am >= ? ORDER BY id`
		)
		.all(vortag)
		.map((aufgabe) => ({ ...aufgabe, erledigtAm: tagDesAbhakens(aufgabe.erledigtAm) }));
}

export function speichereAufgabe(titel: string, faelligAm: Tag | null) {
	datenbank().prepare('INSERT INTO aufgabe (titel, faellig_am) VALUES (?, ?)').run(titel, faelligAm);
}

/** Ein zweites Abhaken, etwa nach einer verlorenen Antwort, lässt den ersten Zeitpunkt stehen. */
export function hakeAufgabeAb(id: number) {
	datenbank()
		.prepare('UPDATE aufgabe SET erledigt_am = ? WHERE id = ? AND erledigt_am IS NULL')
		.run(jetzt().toISOString(), id);
}

/** Liefert `false`, wenn die Aufgabe an einem früheren Tag abgehakt wurde und deshalb erledigt bleibt. */
export function oeffneAufgabe(id: number): boolean {
	const db = datenbank();
	const erledigtAm = tagDesAbhakens(
		db
			.prepare<[number], string | null>('SELECT erledigt_am FROM aufgabe WHERE id = ?')
			.pluck()
			.get(id) ?? null
	);
	if (erledigtAm === null) return true;
	if (!laesstSichOeffnen(erledigtAm, heute())) return false;
	db.prepare('UPDATE aufgabe SET erledigt_am = NULL WHERE id = ?').run(id);
	return true;
}
