import { tagInBerlin } from '#lib/regeln/datum.ts';
import {
	aendereHausarbeit,
	hakeHausarbeitAb,
	istHeuteErledigt,
	naechsterFaelligkeitstag,
	oeffneHausarbeit,
	type Hausarbeit,
	type Hausarbeitsangaben,
	type Rhythmus
} from '#lib/regeln/hausarbeiten.ts';
import { datenbank } from './datenbank.ts';
import { heute, jetzt } from './uhr.ts';

type Zeile = Pick<Hausarbeit, 'id' | 'titel' | 'notiz' | 'erledigtBis' | 'davorErledigtBis'> &
	Rhythmus;

const SPALTEN = `id, titel, notiz, start, anzahl, einheit, erledigt_bis AS erledigtBis,
	(SELECT davor_erledigt_bis FROM hausarbeit_erledigung WHERE hausarbeit_id = hausarbeit.id
	ORDER BY id DESC LIMIT 1) AS davorErledigtBis`;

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

function finde(id: number): Hausarbeit | undefined {
	const zeile = datenbank()
		.prepare<[number], Zeile>(`SELECT ${SPALTEN} FROM hausarbeit WHERE id = ?`)
		.get(id);
	return zeile && ausZeile(zeile);
}

export function speichereHausarbeit({ titel, notiz, rhythmus }: Hausarbeitsangaben) {
	datenbank()
		.prepare('INSERT INTO hausarbeit (titel, notiz, start, anzahl, einheit) VALUES (?, ?, ?, ?, ?)')
		.run(titel, notiz, rhythmus.start, rhythmus.anzahl, rhythmus.einheit);
}

/** Liefert `false`, wenn es die Hausarbeit nicht mehr gibt. */
export function speichereAenderung(id: number, angaben: Hausarbeitsangaben): boolean {
	const hausarbeit = finde(id);
	if (!hausarbeit) return false;

	const { titel, notiz, rhythmus, erledigtBis } = aendereHausarbeit(hausarbeit, angaben);
	datenbank()
		.prepare(
			`UPDATE hausarbeit SET titel = ?, notiz = ?, start = ?, anzahl = ?, einheit = ?, erledigt_bis = ?
			WHERE id = ?`
		)
		.run(titel, notiz, rhythmus.start, rhythmus.anzahl, rhythmus.einheit, erledigtBis, id);
	return true;
}

const speichereErledigtBis = ({ id, erledigtBis }: Hausarbeit) =>
	datenbank().prepare('UPDATE hausarbeit SET erledigt_bis = ? WHERE id = ?').run(erledigtBis, id);

/**
 * Liefert den neuen Stand oder den Grund, warum es nicht geht. Ein zweites Abhaken am selben Tag, etwa nach einer
 * verlorenen Antwort, lässt das erste stehen.
 */
export function speichereAbhaken(id: number): Hausarbeit | 'fehlt' | 'nichtFaellig' {
	const zeitpunkt = jetzt();
	const tag = tagInBerlin(zeitpunkt);
	const hausarbeit = finde(id);
	if (!hausarbeit) return 'fehlt';
	if (istHeuteErledigt(hausarbeit, tag)) return hausarbeit;
	const erledigt = hakeHausarbeitAb(hausarbeit, tag);
	if (!erledigt) return 'nichtFaellig';

	datenbank().transaction(() => {
		datenbank()
			.prepare(
				'INSERT INTO hausarbeit_erledigung (hausarbeit_id, erledigt_am, davor_erledigt_bis) VALUES (?, ?, ?)'
			)
			.run(id, zeitpunkt.toISOString(), erledigt.davorErledigtBis);
		speichereErledigtBis(erledigt);
	})();
	return erledigt;
}

/**
 * Liefert den neuen Stand oder den Grund, warum es nicht geht. Steht die Hausarbeit schon an, etwa nach einer
 * verlorenen Antwort, bleibt sie so.
 */
export function speichereOeffnen(id: number): Hausarbeit | 'fehlt' | 'endgueltig' {
	const tag = heute();
	const hausarbeit = finde(id);
	if (!hausarbeit) return 'fehlt';
	if (hausarbeit.faelligAm <= tag) return hausarbeit;
	const offen = oeffneHausarbeit(hausarbeit, tag);
	if (!offen) return 'endgueltig';

	datenbank().transaction(() => {
		datenbank()
			.prepare(
				`DELETE FROM hausarbeit_erledigung
				WHERE id = (SELECT max(id) FROM hausarbeit_erledigung WHERE hausarbeit_id = ?)`
			)
			.run(id);
		speichereErledigtBis(offen);
	})();
	return offen;
}

/** Endgültig, auch für die Erledigungen. Ein zweites Löschen, etwa nach einer verlorenen Antwort, ist kein Fehler. */
export function loescheHausarbeit(id: number) {
	datenbank().prepare('DELETE FROM hausarbeit WHERE id = ?').run(id);
}
