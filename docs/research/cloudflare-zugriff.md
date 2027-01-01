# Cloudflare: sicherer Zugriff auf den Heimserver

Recherche zu Ticket #3, Stand 31.12.2026. Die Entscheidung fällt in Ticket #6; hier steht nur eine Empfehlung.

## Kurzfassung

- **Es geht, und es passt zum Vorhaben.** Gebraucht werden ein Cloudflare-Konto, eine eigene Domain, ein Container mit `cloudflared` neben der App und eine Access-Regel, die genau eine E-Mail-Adresse zulässt. Am Router muss kein Port geöffnet werden.
- **Kosten:** nur die Domain, grob 5 bis 15 € im Jahr. Tunnel und Access sind im Free-Plan enthalten. Zahlungsdaten müssen trotzdem hinterlegt werden.
- **Handy:** normaler Browser, keine App. Eine Anmeldung hält höchstens einen Monat.
- **Hauptnachteil:** Cloudflare entschlüsselt den Verkehr und kann Termine, Aufgaben und Hausarbeiten technisch im Klartext sehen. Bei Tailscale und WireGuard ist das nicht so.
- **Zweiter Nachteil:** Ohne Cloudflare oder ohne Internet zu Hause ist das Dashboard über diese Adresse nicht erreichbar, auch nicht im eigenen WLAN.

**Empfehlung:** Cloudflare Tunnel mit Access, sofern der Klartext-Zugriff durch Cloudflare akzeptabel ist. Ein technisches Ausschlusskriterium wurde nicht gefunden. Ist er nicht akzeptabel, ist **Tailscale** die bessere Wahl. Reines WireGuard lohnt sich nur, wenn kein Drittanbieter beteiligt sein soll und der Anschluss von außen erreichbar ist.

## Was gebraucht wird

### Domain und Kosten

- Um eine Anwendung über den Tunnel zu veröffentlichen, ist eine Domain bei Cloudflare Pflicht ([Tunnel: Get started](https://developers.cloudflare.com/tunnel/get-started/)). Auch Access verlangt eine aktive Domain im Konto ([Self-hosted application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)).
- Die Domain kann bei einem anderen Anbieter gekauft sein. Am einfachsten ist es, wenn Cloudflare das DNS verwaltet, weil die Einträge dann automatisch entstehen ([Tunnels FAQ](https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/)).
- Cloudflare verkauft Domains zum Einkaufspreis ohne Aufschlag ([Registrar](https://developers.cloudflare.com/registrar/)).

| Endung | Größenordnung pro Jahr | Quelle |
| --- | --- | --- |
| `.com` | rund 11,17 USD: Großhandelspreis 10,97 USD seit 1.11.2026 plus 0,20 USD ICANN-Gebühr (eigene Rechnung, vor Steuern) | [Domain Name Wire](https://domainnamewire.com/2026/04/23/breaking-verisign-raising-wholesale-com-prices/) (Sekundärquelle) |
| `.de` | rund 5 € beim Registrar INWX beworben, Verlängerungspreis nicht bestätigt | [INWX](https://www.inwx.de/en/de-domain) |

**Ohne Domain geht es nicht sinnvoll.** Es gibt „Quick Tunnels“ mit einer `trycloudflare.com`-Adresse, seit `cloudflared` 2026.9.2 sogar mit E-Mail-Code. Cloudflare sieht sie aber nur für Tests vor: Die Adresse wechselt bei jedem neuen Tunnel, und eine Verfügbarkeit wird nicht zugesagt ([Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)).

### Free-Plan

- 0 USD, bis zu 50 Nutzer, Access und Tunnel enthalten, Protokolle bis zu 24 Stunden ([Zero-Trust-Preise](https://www.cloudflare.com/plans/zero-trust-services/)).
- **Zahlungsdaten sind auch im Free-Plan nötig**, belastet wird laut Cloudflare nichts ([Zero Trust: Get started](https://developers.cloudflare.com/cloudflare-one/setup/)).
- Die technischen Grenzen liegen weit über dem Bedarf, zum Beispiel 500 Access-Anwendungen und 1.000 Tunnel ([Account limits](https://developers.cloudflare.com/cloudflare-one/account-limits/)).

## Anmeldung am Handy

Access lehnt standardmäßig alles ab; nur wer eine Allow-Regel erfüllt, kommt durch ([Self-hosted application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)). Für eine Person genügt eine Regel mit genau einer E-Mail-Adresse.

| Methode | Einrichtung | Bewertung |
| --- | --- | --- |
| Cloudflare-Konto | Bei neuen Organisationen voreingestellt und auf Mitglieder des eigenen Kontos beschränkt ([Quelle](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/cloudflare/)) | Am wenigsten Aufwand |
| Google | Eigener OAuth-Client in der Google Cloud Console, kein Workspace nötig ([Quelle](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/google/)) | Bequem, wenn das Handy schon bei Google angemeldet ist |
| Einmalcode per E-Mail | Muss inzwischen selbst aktiviert werden; Code gilt 10 Minuten ([Quelle](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/)) | Als Reserve; so sicher wie das Postfach |

- Zusätzlich kann Access selbst einen zweiten Faktor verlangen, etwa Face ID oder eine Authenticator-App ([Independent MFA](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/independent-mfa/)).
- **Sitzungsdauer:** Standard 24 Stunden, einstellbar bis zu einem Monat, sowohl für die Anwendung als auch global. Läuft nur die Anwendungssitzung ab, erneuert Access sie ohne Nachfrage, solange die globale gilt ([Session management](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/)). Dauerhaft angemeldet bleiben geht also nicht.
- Bei Verlust des Handys lassen sich Sitzungen im Cloudflare-Dashboard widerrufen (gleiche Quelle).

### Folgen für die App

- Hintergrundanfragen können nach Ablauf der Sitzung blockiert werden, ohne dass eine Anmeldung erscheint. Mit dem Header `X-Requested-With: XMLHttpRequest` antwortet Access mit `401`; die App kann dann neu laden ([Session management, AJAX](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/#ajax)).
- Für eine spätere Installation auf dem Homescreen muss das Web-App-Manifest mit `crossorigin="use-credentials"` eingebunden werden, wenn sein Abruf eine Anmeldung braucht ([MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest)).

## Betrieb in Docker

- Cloudflare dokumentiert den Start als Container: `docker run cloudflare/cloudflared:latest tunnel --no-autoupdate run --token <TUNNEL_TOKEN>` ([Get started](https://developers.cloudflare.com/tunnel/get-started/)).
- `cloudflared` baut nur ausgehende Verbindungen auf, eine öffentliche IP ist nicht nötig ([Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/)). Ausgehend muss Port 7844 (TCP/UDP) offen sein ([Tunnel with firewall](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/tunnel-with-firewall/)). CGNAT und DS-Lite stören deshalb nicht (Schlussfolgerung).
- **Das Token ist ein Geheimnis:** Wer es hat, kann den Tunnel betreiben ([Tunnel tokens](https://developers.cloudflare.com/tunnel/reference/tunnel-tokens/)). Besser als die Kommandozeile ist eine Datei über `TUNNEL_TOKEN_FILE` ([Run parameters](https://developers.cloudflare.com/tunnel/reference/run-parameters/#token-file)).
- **Updates:** Im Image ist die Selbstaktualisierung abgeschaltet; aktualisiert wird durch ein neues Image ([Dockerfile](https://github.com/cloudflare/cloudflared/blob/master/Dockerfile)). Dafür braucht es eine feste Routine.
- Vorschlag: App und `cloudflared` in ein gemeinsames Docker-Netz legen und den App-Port nicht am Host veröffentlichen. Dann führt der einzige Weg von außerhalb des Servers durch den Tunnel.
- **Reihenfolge:** erst die Access-Anwendung anlegen, dann die Tunnel-Route. Sonst ist die App bis dahin für alle offen ([Self-hosted application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/)).

## Soll die App das Access-JWT prüfen?

**Ja.** Cloudflare schreibt, der Ursprungsserver *müsse* das Token prüfen, damit Anfragen abgewiesen werden, die Access umgehen, etwa nach einer Fehlkonfiguration ([Self-hosted application, Schritt 3](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/#3-validate-the-access-token)). Zwei Wege:

1. **`cloudflared` prüft** über die Einstellung „Protect with Access“ ([Origin parameters](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/origin-parameters/#access)). Kein Code nötig.
2. **Die App prüft** den Header `Cf-Access-Jwt-Assertion`: Signatur, `iss`, `aud`, `exp` und `nbf`. Die Schlüssel wechseln alle 6 Wochen und müssen vom Team-Endpunkt geladen werden; Cloudflares Beispiel nutzt das npm-Paket `jose` ([Validate JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)).

Vorschlag: Weg 1 einschalten und Weg 2 als kleine Middleware ergänzen, die auch die erlaubte E-Mail-Adresse prüft. Sie schützt dann auch, wenn jemand die App am Tunnel vorbei erreicht.

Hinweis: Nutzt der Tunnel pfadabhängige Regeln mit Access-Prüfung, sollte die URL-Normalisierung aktiv sein. Sie ist seit 2026.10.0 verfügbar und wird erst in neuen Versionen ab 25.01.2027 Standard ([Changelog](https://developers.cloudflare.com/changelog/post/2026-10-22-cloudflared-path-normalization/)). Bei einer Regel für die ganze App ist das voraussichtlich ohne Belang.

## Datenschutz

- **TLS endet bei Cloudflare.** Es gibt zwei getrennte Verbindungen: Browser zu Cloudflare und Cloudflare zum Ursprung ([Encryption modes](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/)). Das Zertifikat, das der Browser sieht, stellt Cloudflare bereit ([SSL/TLS concepts](https://developers.cloudflare.com/ssl/concepts/)). Auch der Tunnel ist verschlüsselt ([Cloudflare Tunnel](https://developers.cloudflare.com/tunnel/)).
- **Folge:** Cloudflare kann alle Inhalte technisch lesen, dazu Anmelde-E-Mail, IP-Adresse und Zugriffszeiten. Das folgt aus dem Aufbau und ist kein Hinweis darauf, dass Cloudflare Inhalte auswertet.
- Für durchgeleitete Inhalte sieht sich Cloudflare als Auftragsverarbeiter, für andere personenbezogene Daten als Verantwortlicher ([Privacy Policy, Abschnitt 6](https://www.cloudflare.com/privacypolicy/)).
- HTML und JSON werden standardmäßig nicht im CDN zwischengespeichert ([Default cache behavior](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)). Die App sollte für persönliche Daten trotzdem `Cache-Control: no-store` setzen.

## Grenzen

Für eine kleine Web-App ist keine davon relevant:

- Uploads bis 100 MB im Free-Plan ([Default cache behavior](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/)).
- Antwortet die App 125 Sekunden lang nicht, bricht Cloudflare mit Fehler 524 ab ([Connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/)).
- Videos und andere große Dateien dürfen nicht einfach über den Free-Plan ausgeliefert werden ([Tunnels FAQ](https://developers.cloudflare.com/cloudflare-one/faq/cloudflare-tunnels-faq/)).

## Verhalten bei Ausfällen

| Fall | Folge mit Cloudflare |
| --- | --- |
| Server, `cloudflared` oder Internet zu Hause aus | Cloudflare zeigt Fehler 1033 ([Quelle](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1033/)) |
| Access gestört | Access blockiert im Zweifel. Am 12.06.2025 scheiterten während eines Ausfalls von 2 Std. 28 Min. alle identitätsbasierten Anmeldungen ([Bericht](https://blog.cloudflare.com/cloudflare-service-outage-june-12-2025/)). Am 18.11.2025 scheiterten die meisten Anmeldungen; bestehende Sitzungen blieben gültig ([Bericht](https://blog.cloudflare.com/18-november-2025-outage/)) |
| Cloudflare-Netz gestört | Nicht erreichbar; am 18.11.2025 kamen 5xx-Fehler (gleicher Bericht) |

Cloudflare hat danach ein Programm für mehr Ausfallsicherheit abgeschlossen ([Bericht vom 01.05.2026](https://blog.cloudflare.com/code-orange-fail-small-complete/)). Kleinere Störungen stehen weiter regelmäßig auf der [Statusseite](https://www.cloudflarestatus.com/history). Bei Ausfall des Tunnels kann Cloudflare eine Benachrichtigung schicken, auch im Free-Plan ([Observability](https://developers.cloudflare.com/tunnel/observability/#notifications)).

**Im eigenen WLAN** läuft der Zugriff über dieselbe Adresse, also durchs Internet zu Cloudflare und zurück. Ohne Internet geht er nicht, obwohl der Server im selben Netz steht (Schlussfolgerung aus dem Aufbau). Ein lokaler Notzugang wäre möglich, kostet aber Aufwand:

- Der App-Port müsste im Heimnetz offen sein, und die App bräuchte dort eine eigene Anmeldung, weil kein Access-JWT ankommt.
- Ohne eigenes Zertifikat liefe er über HTTP. Funktionen wie Service Worker setzen HTTPS voraus ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)).

## Vergleich

| | Cloudflare Tunnel + Access | Tailscale | WireGuard pur |
| --- | --- | --- | --- |
| Kosten | Domain, ca. 5 bis 15 €/Jahr | 0 USD im Personal-Plan, nur nicht-kommerziell ([Preise](https://tailscale.com/pricing)) | 0 €, eventuell Domain oder gemieteter Server |
| Am Handy | Nur Browser | App und aktives VPN | App und aktives VPN ([Apps](https://www.wireguard.com/install/)) |
| CGNAT/DS-Lite | Kein Problem | Kein Problem; notfalls über Relays ([DERP](https://tailscale.com/kb/1232/derp-servers)) | Problem, siehe unten |
| HTTPS | Automatisch | Let's Encrypt für `*.ts.net` ([HTTPS](https://tailscale.com/kb/1153/enabling-https)), einfach über `tailscale serve` ([Serve](https://tailscale.com/kb/1312/serve)) | Selbst lösen, z. B. eigene Domain und DNS-01 ([Let's Encrypt](https://letsencrypt.org/docs/challenge-types/)) |
| Wer sieht Inhalte? | Cloudflare | Niemand außer den eigenen Geräten; Ende-zu-Ende verschlüsselt ([Encryption](https://tailscale.com/kb/1504/encryption)) | Niemand außer den eigenen Geräten |
| Öffentliche Angriffsfläche | Anmeldeseite im Internet, App dahinter | Keine öffentliche Webadresse | Ein offener UDP-Port |
| Anbieter fällt aus | Kein Zugriff oder keine neue Anmeldung | Bestehende Geräte laufen meist weiter ([Quelle](https://tailscale.com/kb/1091/what-happens-if-the-coordination-server-is-down)) | Kein Anbieter |
| Einrichtung | Mittel | Gering | Hoch |

**Tailscale im Alltag**

- iOS und Android erlauben nur ein aktives VPN gleichzeitig ([Quelle](https://tailscale.com/kb/1105/other-vpns)). Wer schon ein anderes VPN nutzt, muss wechseln.
- Unter iOS kann sich das VPN automatisch verbinden ([VPN On Demand](https://tailscale.com/kb/1291/ios-vpn-on-demand)).
- Geräte müssen sich standardmäßig alle 180 Tage neu anmelden; für den Server lässt sich das abschalten ([Key expiry](https://tailscale.com/kb/1028/key-expiry)).
- Der Gerätename landet mit dem HTTPS-Zertifikat in einem öffentlichen Verzeichnis ([HTTPS](https://tailscale.com/kb/1153/enabling-https)). Er sollte nichts Persönliches enthalten.
- Tailscale läuft ebenfalls in Docker ([Docker](https://tailscale.com/kb/1282/docker)).

**WireGuard und DS-Lite**

Bei DS-Lite teilen sich mehrere Kunden eine öffentliche IPv4-Adresse hinter einem NAT des Anbieters ([RFC 6333](https://www.rfc-editor.org/rfc/rfc6333)). Bei CGNAT lässt sich dieses NAT nicht selbst für eine Portfreigabe konfigurieren ([Tailscale zu NAT](https://tailscale.com/blog/how-nat-traversal-works)). WireGuard bringt keine Vermittlung über Dritte mit, eine Seite muss also direkt erreichbar sein. Auswege sind IPv6 auf beiden Seiten oder ein gemieteter Server als Zwischenstation.

**Cloudflare Mesh**, ein privates Netz von Cloudflare, gibt es auch im Free-Plan ([Mesh](https://developers.cloudflare.com/mesh/get-started/)). Es braucht aber wie Tailscale eine App auf dem Handy und bringt hier keinen erkennbaren Vorteil.

## Spricht etwas gegen Cloudflare?

Kein K.-o.-Kriterium. Vier Punkte sollten in #6 bewusst akzeptiert werden:

1. Cloudflare kann persönliche Inhalte technisch mitlesen.
2. Der Zugriff hängt an Cloudflare und am Internetanschluss, auch zu Hause.
3. Eine Domain und hinterlegte Zahlungsdaten sind nötig.
4. Mindestens einmal im Monat ist eine neue Anmeldung fällig.

Dafür ist es die einzige der drei Varianten, die am Handy ganz ohne App auskommt. Das passt am besten zu „nur im Browser auf dem Handy“.

## Nicht bestätigt

- Der genaue `.com`-Preis bei Cloudflare nach der Erhöhung vom November 2026. Die Zahl oben ist gerechnet.
- Ob Cloudflare selbst `.de`-Domains verkauft. Eine `.de`-Domain von einem anderen Registrar funktioniert unabhängig davon.
- Der Verlängerungspreis für `.de` bei INWX.
- Welche Zahlungsmittel Cloudflare für den Free-Plan annimmt.
- Ob der vorhandene Internetanschluss CGNAT oder DS-Lite nutzt. Das ist nur für WireGuard entscheidend.
- Wie sich die Access-Anmeldung in einer auf dem iPhone-Homescreen installierten Web-App verhält. Das sollte am Gerät getestet werden.
- Nichts davon wurde praktisch ausprobiert; alle Angaben stammen aus Dokumentation.
