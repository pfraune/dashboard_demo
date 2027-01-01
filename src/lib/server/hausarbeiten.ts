import {
	aendereHausarbeit,
	naechsterFaelligkeitstag,
	type Hausarbeit,
	type Hausarbeitsangaben,
	type Rhythmus
} from '#lib/regeln/hausarbeiten.ts';
import { datenbank } from './datenbank.ts';

type Zeile = Pick<Hausarbeit, 'id' | 'titel' | 'notiz' | 'erledigtBis'> & Rhythmus;

const SPALTEN = 'id, titel, notiz, start, anzahl, einheit, erledigt_bis AS erledigtBis';

const ausZeile = ({ start, anzahl, einheit, erledigtBis, ...zeile }: Zeile): Hausarbeit => {
	const rhythmus = { start, anzahl, einheit };
	return {
		art: 'hausarbeit',
		...zeile,
		rhythmus,
		erledigtBis,
		faelligAm: naechsterFaelligkeitstag(rhythmus, erledigtBis)
	};
};

export function alleHausarbeiten(): Hausarbeit[] {
	return datenbank()
		.prepare<[], Zeile>(`SELECT ${SPALTEN} FROM hausarbeit ORDER BY id`)
		.all()
		.map(ausZeile);
}

export function speichereHausarbeit({ titel, notiz, rhythmus }: Hausarbeitsangaben) {
	datenbank()
		.prepare('INSERT INTO hausarbeit (titel, notiz, start, anzahl, einheit) VALUES (?, ?, ?, ?, ?)')
		.run(titel, notiz, rhythmus.start, rhythmus.anzahl, rhythmus.einheit);
}

/** Liefert `false`, wenn es die Hausarbeit nicht mehr gibt. */
export function speichereAenderung(id: number, angaben: Hausarbeitsangaben): boolean {
	const zeile = datenbank()
		.prepare<[number], Zeile>(`SELECT ${SPALTEN} FROM hausarbeit WHERE id = ?`)
		.get(id);
	if (!zeile) return false;

	const { titel, notiz, rhythmus, erledigtBis } = aendereHausarbeit(ausZeile(zeile), angaben);
	datenbank()
		.prepare(
			`UPDATE hausarbeit SET titel = ?, notiz = ?, start = ?, anzahl = ?, einheit = ?, erledigt_bis = ?
			WHERE id = ?`
		)
		.run(titel, notiz, rhythmus.start, rhythmus.anzahl, rhythmus.einheit, erledigtBis, id);
	return true;
}

/** Endgültig. Ein zweites Löschen, etwa nach einer verlorenen Antwort, ist kein Fehler. */
export function loescheHausarbeit(id: number) {
	datenbank().prepare('DELETE FROM hausarbeit WHERE id = ?').run(id);
}
