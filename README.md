# Persönliches Dashboard

Zeigt auf dem Handy, was ansteht, und hält fest, was erledigt ist. Begriffe stehen in [GLOSSARY.md](GLOSSARY.md), Entscheidungen in [docs/adr](docs/adr).

## Starten

Voraussetzung ist Node.js 26 (die genaue Version steht in `.node-version`). Node.js 24 funktioniert ebenfalls.

```sh
npm ci
npm run dev
```

Das Dashboard läuft dann unter <http://localhost:5173>. Die Daten liegen in `data/dashboard.db` und bleiben nach einem Neustart erhalten.

`npm run dev` prüft keine Konten, deshalb nicht mit `--host` im WLAN freigeben. Die gebaute Anwendung enthält diese Ausnahme nicht. Sie vertraut der Kontoangabe von Tailscale Serve und darf nach [ADR 0001](docs/adr/0001-zugriff-ueber-tailscale.md) nur darüber erreichbar sein. `build/index.js` deshalb nicht direkt starten, denn das lauscht ohne `SOCKET_PATH` auf allen Netzwerkadressen.

## Auf dem Server betreiben

Die [Anleitung](docs/einrichtung.md) beschreibt die Einrichtung Schritt für Schritt. Die Compose-Datei und der Befehl zum Aktualisieren und Zurückkehren liegen in `betrieb`. GitHub Actions veröffentlicht nach erfolgreichen Tests auf `main` ein neues Image.

## Testen

Einmalig den Testbrowser laden:

```sh
npx playwright install webkit
```

| Befehl                 | Prüft                                                         |
| ---------------------- | ------------------------------------------------------------- |
| `npm test`             | alles außer Image und Betrieb                                 |
| `npm run check`        | Typen                                                         |
| `npm run test:regeln`  | die Regeln für Datum, Aufgaben und Hausarbeiten               |
| `npm run test:browser` | die gebaute Anwendung im Browser in Handygröße, mit Kontrasten |

Das fertige Image, die Compose-Datei sowie Aktualisieren und Zurückkehren prüft `docker build -t dashboard:test . && bash tests/image.sh dashboard:test && bash tests/compose.sh dashboard:test && bash tests/betrieb.sh dashboard:test`. Unter Linux braucht `tests/betrieb.sh` root-Rechte.

Jeder Browsertest startet eine eigene Anwendung mit leerer Datenbank. Die Uhr steht auf dem 1. Januar 2027, 12 Uhr, und lässt sich im Test mit `anwendung.stelleUhr('2027-01-02T08:00:00+01:00')` umstellen.

## Einstellungen

| Umgebungsvariable     | Bedeutung                                                                               |
| --------------------- | --------------------------------------------------------------------------------------- |
| `DASHBOARD_DATENBANK` | Pfad der Datenbank, sonst `data/dashboard.db`                                           |
| `DASHBOARD_KONTEN`    | Tailscale-Konten mit Zugang, mit Komma getrennt. Fehlt die Angabe, kommt niemand hinein. |
| `DASHBOARD_UHR_DATEI` | Nur für Tests: Datei mit dem Zeitpunkt, der als „jetzt“ gilt, z. B. `2027-01-01T12:00:00+01:00` |

## Datenbankstruktur ändern

Eine neue Datei mit der nächsten Nummer in `src/lib/server/migrationen` anlegen. Sie läuft beim nächsten Start automatisch. Vorhandene Dateien nicht mehr ändern.
