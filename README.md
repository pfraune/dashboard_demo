# Persönliches Dashboard

Zeigt auf dem Handy, was ansteht, und hält fest, was erledigt ist. Begriffe stehen in [GLOSSARY.md](GLOSSARY.md), Entscheidungen in [docs/adr](docs/adr).

## Starten

Voraussetzung ist Node.js 26 (die genaue Version steht in `.node-version`). Node.js 24 funktioniert ebenfalls.

```sh
npm ci
npm run dev
```

Das Dashboard läuft dann unter <http://localhost:5173>. Die Daten liegen in `data/dashboard.db` und bleiben nach einem Neustart erhalten.

Das Dashboard hat noch keine Zugangsprüfung und darf nach [ADR 0001](docs/adr/0001-zugriff-ueber-tailscale.md) nur über Tailscale erreichbar sein. Deshalb nicht mit `--host` im WLAN freigeben und `build/index.js` nicht direkt starten, denn das lauscht auf allen Netzwerkadressen.

## Testen

Einmalig den Testbrowser laden:

```sh
npx playwright install webkit
```

| Befehl                 | Prüft                                                         |
| ---------------------- | ------------------------------------------------------------- |
| `npm test`             | alles                                                         |
| `npm run check`        | Typen                                                         |
| `npm run test:regeln`  | die Regeln für Datum, Aufgaben und Hausarbeiten               |
| `npm run test:browser` | die gebaute Anwendung im Browser in Handygröße, mit Kontrasten |

Jeder Browsertest startet eine eigene Anwendung mit leerer Datenbank. Die Uhr steht auf dem 1. Januar 2027, 12 Uhr, und lässt sich im Test mit `anwendung.stelleUhr('2027-01-02T08:00:00+01:00')` umstellen.

## Einstellungen

| Umgebungsvariable     | Bedeutung                                                                               |
| --------------------- | --------------------------------------------------------------------------------------- |
| `DASHBOARD_DATENBANK` | Pfad der Datenbank, sonst `data/dashboard.db`                                           |
| `DASHBOARD_UHR_DATEI` | Nur für Tests: Datei mit dem Zeitpunkt, der als „jetzt“ gilt, z. B. `2027-01-01T12:00:00+01:00` |

## Datenbankstruktur ändern

Eine neue Datei mit der nächsten Nummer in `src/lib/server/migrationen` anlegen. Sie läuft beim nächsten Start automatisch. Vorhandene Dateien nicht mehr ändern.
