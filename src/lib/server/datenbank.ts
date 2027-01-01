import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// Eine Änderung der Struktur ist eine neue Datei mit der nächsten Nummer. Vorhandene Dateien bleiben unverändert.
const migrationen = Object.entries(
	import.meta.glob<string>('./migrationen/*.sql', {
		query: '?raw',
		import: 'default',
		eager: true
	})
)
	.sort(([a], [b]) => (a < b ? -1 : 1))
	.map(([, sql]) => sql);

/** Bringt die Struktur auf den neuesten Stand. `user_version` zählt die bereits ausgeführten Dateien. */
function aktualisiereStruktur(db: Database.Database) {
	db.transaction(() => {
		const stand = db.pragma('user_version', { simple: true }) as number;
		if (stand > migrationen.length) {
			throw new Error(
				`Die Datenbank hat Stand ${stand}, diese Version kennt nur ${migrationen.length}. Bitte die neuere Version starten.`
			);
		}
		for (const sql of migrationen.slice(stand)) db.exec(sql);
		db.pragma(`user_version = ${migrationen.length}`);
	}).immediate();
}

function oeffne() {
	const pfad = process.env.DASHBOARD_DATENBANK || 'data/dashboard.db';
	mkdirSync(dirname(pfad), { recursive: true });
	const db = new Database(pfad);
	try {
		db.pragma('journal_mode = WAL');
		db.pragma('foreign_keys = ON');
		aktualisiereStruktur(db);
	} catch (fehler) {
		db.close();
		throw fehler;
	}
	return db;
}

let verbindung: Database.Database | undefined;

export function datenbank(): Database.Database {
	return (verbindung ??= oeffne());
}
