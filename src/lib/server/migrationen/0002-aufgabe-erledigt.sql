-- Zeitpunkt des Abhakens in UTC, z. B. 2027-01-01T11:00:00.000Z, leer bei offenen Aufgaben
ALTER TABLE aufgabe ADD COLUMN erledigt_am TEXT
	CHECK (erledigt_am IS strftime('%Y-%m-%dT%H:%M:%fZ', erledigt_am));
