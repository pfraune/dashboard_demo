-- Freiwillige Notiz, leer bei Aufgaben ohne Notiz
ALTER TABLE aufgabe ADD COLUMN notiz TEXT CHECK (trim(notiz) <> '');
