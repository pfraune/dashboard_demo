import type { Tag } from '#lib/regeln/datum.ts';
import { datenbank } from './datenbank.ts';

export interface Aufgabe {
	id: number;
	titel: string;
	faelligAm: Tag | null;
}

export function offeneAufgaben(): Aufgabe[] {
	return datenbank()
		.prepare<[], Aufgabe>('SELECT id, titel, faellig_am AS faelligAm FROM aufgabe ORDER BY id')
		.all();
}

export function speichereAufgabe(titel: string, faelligAm: Tag | null) {
	datenbank().prepare('INSERT INTO aufgabe (titel, faellig_am) VALUES (?, ?)').run(titel, faelligAm);
}
