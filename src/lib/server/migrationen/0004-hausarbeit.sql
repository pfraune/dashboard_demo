CREATE TABLE hausarbeit (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	titel TEXT NOT NULL CHECK (trim(titel) <> ''),
	-- Freiwillige Notiz, leer bei Hausarbeiten ohne Notiz
	notiz TEXT CHECK (trim(notiz) <> ''),
	-- Rhythmus: alle `anzahl` Einheiten ab `start`, einem reinen Datum JJJJ-MM-TT
	start TEXT NOT NULL CHECK (start IS date(start)),
	anzahl INTEGER NOT NULL CHECK (anzahl >= 1),
	einheit TEXT NOT NULL CHECK (einheit IN ('tage', 'wochen', 'monate')),
	-- Alle Fälligkeitstage bis einschließlich diesem sind erledigt, leer ohne Erledigung
	erledigt_bis TEXT CHECK (erledigt_bis IS date(erledigt_bis))
) STRICT;
