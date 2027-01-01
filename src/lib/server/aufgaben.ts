import { laesstSichOeffnen, type Angaben, type Aufgabe } from '#lib/regeln/aufgaben.ts';
import { tagInBerlin, tageSpaeter, type Tag } from '#lib/regeln/datum.ts';
import { datenbank } from './datenbank.ts';
import { heute, jetzt } from './uhr.ts';

type Zeile = Omit<Aufgabe, 'art' | 'erledigtAm'> & { erledigtUm: string | null };

const tagDesAbhakens = (zeitpunkt: string | null): Tag | null =>
	zeitpunkt === null ? null : tagInBerlin(new Date(zeitpunkt));

/** Alle offenen und die zuletzt erledigten Aufgaben. Welche davon zu sehen sind, entscheiden die Regeln. */
export function aktuelleAufgaben(): Aufgabe[] {
	// Gespeichert ist UTC, der deutsche Tag beginnt dort schon am Vortag.
	const vortag = tageSpaeter(heute(), -1);
	return datenbank()
		.prepare<[Tag], Zeile>(
			`SELECT id, titel, faellig_am AS faelligAm, notiz, erledigt_am AS erledigtUm FROM aufgabe
			WHERE erledigt_am IS NULL OR erledigt_am >= ? ORDER BY id`
		)
		.all(vortag)
		.map(({ erledigtUm, ...aufgabe }) => ({
			art: 'aufgabe',
			...aufgabe,
			erledigtAm: tagDesAbhakens(erledigtUm)
		}));
}

export function speichereAufgabe(titel: string, faelligAm: Tag | null) {
	datenbank().prepare('INSERT INTO aufgabe (titel, faellig_am) VALUES (?, ?)').run(titel, faelligAm);
}

/** Liefert `false`, wenn es die Aufgabe nicht mehr gibt. */
export function aendereAufgabe(id: number, { titel, faelligAm, notiz }: Angaben): boolean {
	const { changes } = datenbank()
		.prepare('UPDATE aufgabe SET titel = ?, faellig_am = ?, notiz = ? WHERE id = ?')
		.run(titel, faelligAm, notiz, id);
	return changes > 0;
}

/** Endgültig. Ein zweites Löschen, etwa nach einer verlorenen Antwort, ist kein Fehler. */
export function loescheAufgabe(id: number) {
	datenbank().prepare('DELETE FROM aufgabe WHERE id = ?').run(id);
}

/** Ein zweites Abhaken, etwa nach einer verlorenen Antwort, lässt den ersten Zeitpunkt stehen. */
export function hakeAufgabeAb(id: number) {
	datenbank()
		.prepare('UPDATE aufgabe SET erledigt_am = ? WHERE id = ? AND erledigt_am IS NULL')
		.run(jetzt().toISOString(), id);
}

/** An einem früheren Tag abgehakt. Solche Aufgaben bleiben unverändert gespeichert. */
export function istEndgueltigErledigt(id: number): boolean {
	const erledigtAm = tagDesAbhakens(
		datenbank()
			.prepare<[number], string | null>('SELECT erledigt_am FROM aufgabe WHERE id = ?')
			.pluck()
			.get(id) ?? null
	);
	return erledigtAm !== null && !laesstSichOeffnen(erledigtAm, heute());
}

/** Liefert `false`, wenn die Aufgabe an einem früheren Tag abgehakt wurde und deshalb erledigt bleibt. */
export function oeffneAufgabe(id: number): boolean {
	if (istEndgueltigErledigt(id)) return false;
	datenbank().prepare('UPDATE aufgabe SET erledigt_am = NULL WHERE id = ?').run(id);
	return true;
}
