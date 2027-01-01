# Coding Standards

Maßstab für die Review. Hier steht nur, was keine automatische Prüfung abdeckt. Begriffe regelt [GLOSSARY.md](GLOSSARY.md).

## Code

- Eigene Bezeichner, Testnamen und sichtbare Texte sind deutsch. Namen aus Bibliotheken bleiben, wie sie sind.
- Kommentare sind deutsch und nennen den Grund: eine Falle, eine Abwägung, eine Annahme über fremde Software.
- Browsertests prüfen die gebaute Anwendung über die Oberfläche oder HTTP, Vitest prüft die Regeln in `src/lib/regeln`.

## Öffentliches Repo

Code, Anleitungen, Issues und Pull Requests kann jeder lesen. Konten heißen dort `ich@example.com`, das Tailnet `<dein-tailnet>` oder `beispiel`. Echte Mailadressen, Gerätenamen, IP-Adressen und Angaben zum Server gehören nur in die `.env` auf dem Server.

## Commits und Pull Requests

- Commits sind englisch, die Betreffzeile steht im Imperativ. Gehört der Commit zu einem Issue, endet der Text mit `Refs #n`.
- Pull Requests sind deutsch. Schließt der Merge ein Issue, steht `Closes #n` im Text.
