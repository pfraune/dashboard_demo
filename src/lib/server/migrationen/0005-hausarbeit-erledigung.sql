-- Jedes Abhaken einer Hausarbeit. Wiederöffnen entfernt die letzte Erledigung, sonst bleibt alles gespeichert.
CREATE TABLE hausarbeit_erledigung (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	hausarbeit_id INTEGER NOT NULL REFERENCES hausarbeit (id) ON DELETE CASCADE,
	-- Zeitpunkt des Abhakens in UTC, z. B. 2027-01-01T11:00:00.000Z
	erledigt_am TEXT NOT NULL CHECK (erledigt_am IS strftime('%Y-%m-%dT%H:%M:%fZ', erledigt_am)),
	-- `erledigt_bis` der Hausarbeit vor dem Abhaken, leer bei der ersten Erledigung
	davor_erledigt_bis TEXT CHECK (davor_erledigt_bis IS date(davor_erledigt_bis))
) STRICT;

CREATE INDEX hausarbeit_erledigung_hausarbeit ON hausarbeit_erledigung (hausarbeit_id);
