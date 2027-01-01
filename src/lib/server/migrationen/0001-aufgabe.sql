CREATE TABLE aufgabe (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	titel TEXT NOT NULL CHECK (trim(titel) <> ''),
	-- Reines Datum JJJJ-MM-TT, leer bei Aufgaben ohne Datum
	faellig_am TEXT CHECK (faellig_am IS date(faellig_am))
) STRICT;
