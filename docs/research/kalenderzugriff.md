# Kalenderzugriff: Google und Apple Kalender auslesen

Recherche zu Issue #2, Stand 31.12.2026. Die Entscheidung fällt in Issue #7.

## Kurzfassung

- **Google:** Drei Wege taugen: die Calendar API mit OAuth, die geheime iCal-Adresse und ein Dienstkonto mit freigegebenem Kalender. CalDAV geht auch, bringt hier aber keinen Vorteil.
- **Apple (iCloud):** Praktisch bleiben zwei Wege: CalDAV mit app-spezifischem Passwort oder ein öffentlicher Kalenderlink. Apples neue OAuth-Anmeldung ist noch ein Pilotprogramm.
- **Gemeinsamer Weg:** CalDAV und ICS decken technisch beide Dienste ab, aber jeweils mit einem Haken. CalDAV verlangt bei Google trotzdem OAuth. ICS verlangt bei iCloud, dass der Kalender öffentlich geschaltet wird.
- **Neu bei Google:** Der „Personal mode“ für OAuth-Apps mit nur einem Nutzer braucht keine Prüfung und ist vom 7-Tage-Ablauf ausgenommen. Das bisherige Hauptproblem privater OAuth-Apps entfällt damit.

### Empfehlung

1. **Google: Calendar API, OAuth im Personal mode, nur Lese-Scopes.** Google löst Serientermine selbst auf, die Rechte sind wirklich nur lesend, und alle Kalender des Kontos sind über eine Anmeldung erreichbar.
2. **iCloud: CalDAV mit app-spezifischem Passwort**, über `tsdav` und `node-ical`. So bleiben die Kalender privat. Der Haken: Das Passwort ist nicht auf Lesen beschränkt (siehe [Rechte bei iCloud](#rechte-bei-icloud)).
3. **Beide hinter eine gemeinsame interne Schnittstelle legen**, die Termine in einem einheitlichen Format liefert. Der Rest des Dashboards merkt dann nicht, woher ein Termin kommt.

**Einfachere Alternative für Google:** die geheime iCal-Adresse. Sie braucht weder Cloud-Projekt noch OAuth und nutzt denselben ICS-Parser wie iCloud. Dafür gibt es eine Adresse je Kalender, Serientermine muss das Dashboard selbst auflösen, und Google nennt keine Aktualität.

## Vergleich Google

| | Calendar API mit OAuth | Geheime iCal-Adresse | Dienstkonto + Freigabe | CalDAV |
|---|---|---|---|---|
| Einrichtung | Cloud-Projekt, API aktivieren, einmal im Browser zustimmen | Link aus den Einstellungen kopieren | Cloud-Projekt, Schlüssel, jeden Kalender freigeben | wie OAuth |
| Zugangsdaten | Refresh Token | geheimer Link | Schlüsseldatei | Refresh Token |
| Haltbarkeit | siehe unten | bis zum Zurücksetzen | kein festes Ablaufdatum gefunden | wie OAuth |
| Rechte | nur lesend möglich | nur lesend | nur lesend möglich | Lese-Scope nicht bestätigt |
| Serientermine | löst Google auf | selbst auflösen | löst Google auf | selbst auflösen oder `expand` |
| Mehrere Kalender | alle über eine Anmeldung | ein Link je Kalender | jeder einzeln freigegeben | mehrere möglich |

### Calendar API mit OAuth

**Einrichtung und Haltbarkeit**

- Ein Projekt im Status „Testing“ bekommt Refresh Tokens, die nach 7 Tagen ablaufen ([Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)). Für ein dauerhaft laufendes Dashboard ist das unbrauchbar.
- Im **Personal mode** darf nur das Google-Konto zustimmen, das die App angelegt hat. Es gibt keine Prüfung, keine Warnseite und keinen 7-Tage-Ablauf. Die Wahl ist endgültig: Ein bestehendes Projekt lässt sich nicht umstellen ([Manage App Audience](https://support.google.com/cloud/answer/15549945?hl=en)).
- Einrichtung laut Google über eine eigene Einstiegsseite, die Projekt und OAuth-Client in einem Schritt anlegt. Die Calendar API muss danach eventuell noch von Hand aktiviert werden ([Get started](https://support.google.com/cloud/answer/15544987?hl=en)).
- Rückfallweg: „External“ mit Status „In production“. Apps für weniger als 100 Personen dürfen ungeprüft bleiben, zeigen aber eine Warnseite ([When is verification not needed](https://support.google.com/cloud/answer/13464323?hl=en)).
- Ein Refresh Token kann trotzdem ungültig werden: durch Widerruf, nach sechs Monaten ohne Nutzung, durch zeitlich begrenzte Zustimmung oder ab mehr als 100 Tokens je Konto und Client ([Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)). Das Dashboard braucht deshalb einen sichtbaren Zustand „neu anmelden“.

**Rechte**

- `calendar.readonly` erlaubt nur das Lesen aller zugänglichen Kalender. Enger geht es mit `calendar.events.readonly` plus `calendar.calendarlist.readonly` ([Scopes](https://developers.google.com/workspace/calendar/api/auth)).

**Aktualität**

- Abfragen gehen direkt an die API. Mit `syncToken` liefert sie nur Änderungen; ist das Token abgelaufen, kommt Status 410 und es muss neu geladen werden. `syncToken` lässt sich nicht mit `timeMin`, `timeMax` oder `orderBy` kombinieren ([Events: list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list)).
- Für ein kleines Dashboard reicht daher eine einfache Abfrage des sichtbaren Zeitraums alle paar Minuten.
- Push-Benachrichtigungen gibt es, sie brauchen aber einen per HTTPS erreichbaren Server mit gültigem Zertifikat, müssen erneuert werden und sind nicht völlig zuverlässig ([Push](https://developers.google.com/workspace/calendar/api/guides/push)). Für v1 unnötig.

**Limits und Kosten**

- 10.000 Anfragen pro Minute je Projekt, 600 pro Minute je Nutzer. Die voreingestellte Standard-Stufe erzeugt keine Kosten; die Abrechnung ab 1. April 2027 betrifft die höhere „Scaled“-Stufe ([Quotas](https://developers.google.com/workspace/calendar/api/guides/quota)).

**Serientermine und Zeitzonen**

- `singleEvents=true` löst Serien in Einzeltermine auf. `timeZone` legt die Zeitzone der Antwort fest ([Events: list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list)).
- Bei ganztägigen Terminen hat die Zeitzone keine Bedeutung ([Calendars and events](https://developers.google.com/workspace/calendar/api/concepts/events-calendars)). Sie müssen als reines Datum behandelt werden.

**Mehrere und geteilte Kalender**

- Die Kalenderliste nennt je Kalender Namen, Farbe, Zeitzone und Zugriffsrolle. Mit der Rolle `reader` erscheinen private Termine nur ohne Details ([CalendarList](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList)).

### Geheime iCal-Adresse

- Zu finden unter Einstellungen > Kalender > „Integrate calendar“. Der Zugriff ist nur lesend, „Reset“ erzeugt eine neue Adresse. Bei Arbeits- oder Schulkonten kann der Administrator sie sperren ([Google Kalender-Hilfe](https://support.google.com/calendar/answer/37648?hl=en)).
- Wer den Link hat, sieht den Kalender. Er gehört wie ein Passwort in die Server-Konfiguration.
- **Aktualität:** Google dokumentiert keine. Ein eigener Abruf eines öffentlichen Google-Feiertagskalenders am 31.12.2026 kam mit `Cache-Control: no-cache, no-store` und einem `DTSTAMP` vom Zeitpunkt des Abrufs. Das spricht für eine Erzeugung bei jedem Abruf, belegt aber nicht, wie schnell Änderungen an privaten Kalendern erscheinen.
- Die oft genannten Verzögerungen von Stunden betreffen meist den umgekehrten Fall: Google oder eine andere App abonniert einen fremden Kalender. Das Dashboard bestimmt sein Abrufintervall selbst.

### Dienstkonto mit freigegebenem Kalender

- Ein Dienstkonto gehört zur Anwendung, eine Zustimmung im Browser entfällt ([Google OAuth 2.0](https://developers.google.com/identity/protocols/oauth2)).
- Man gibt den Kalender an die E-Mail-Adresse des Dienstkontos frei. Google beschreibt dieses Muster offiziell für Dokumente und Ordner ([Create credentials](https://developers.google.com/workspace/guides/create-credentials)). Für private Kalender fand sich nur ein Beleg aus einem Fremdprojekt ([google-calendar-mcp, PR 192](https://github.com/nspady/google-calendar-mcp/pull/192)).
- Nachteile: Freigabe mit Leserecht (`reader`) verbirgt die Details privater Termine ([CalendarList](https://developers.google.com/workspace/calendar/api/v3/reference/calendarList)). Fremde Kalender kann man nur weitergeben, wenn man dort Freigaben verwalten darf ([Kalender freigeben](https://support.google.com/calendar/answer/37082?hl=en)).
- Seit dem Personal mode ist dieser Weg vor allem ein Ersatz, falls OAuth Probleme macht.

### CalDAV bei Google

- Verlangt HTTPS und OAuth 2.0; Anmeldung mit Passwort wird mit 401 abgewiesen. Limits: 10.000 Anfragen pro Minute je Projekt, 3.000 je Nutzer ([CalDAV Guide](https://developers.google.com/workspace/calendar/caldav/v2/guide)).
- `tsdav` nennt dafür den vollen Scope `calendar`, also auch Schreibrechte ([tsdav, Cloud providers](https://github.com/natelindev/tsdav/blob/main/docs/src/content/docs/cloud-providers.md)). Ob `calendar.readonly` genügt, ist nicht bestätigt.

## Vergleich Apple (iCloud)

| | CalDAV mit app-spezifischem Passwort | Öffentlicher Kalenderlink | OAuth („Apple Account authorization“) |
|---|---|---|---|
| Einrichtung | Passwort im Apple-Konto erzeugen | je Kalender „Public Calendar“ einschalten | nicht frei verfügbar |
| Haltbarkeit | bis Widerruf oder Änderung des Apple-Passworts | nicht dokumentiert, vermutlich bis zum Abschalten | unbekannt |
| Rechte | nicht auf Lesen beschränkbar | nur lesend | unbekannt |
| Vertraulichkeit | Kalender bleiben privat | jeder mit dem Link liest mit | – |
| Serientermine | selbst auflösen | selbst auflösen | – |
| Mehrere Kalender | über eine Anmeldung | ein Link je Kalender, nur eigene | – |

### CalDAV mit app-spezifischem Passwort

- Voraussetzung ist Zwei-Faktor-Authentifizierung. Bis zu 25 Passwörter sind möglich und einzeln widerrufbar. **Wird das Apple-Passwort geändert, verfallen alle automatisch** ([Apple 102654](https://support.apple.com/en-us/102654)).
- Adresse: `https://caldav.icloud.com`. Ein Test ohne Zugangsdaten am 31.12.2026 ergab `401` mit `WWW-Authenticate: Basic`; der Server lebt und nimmt diese Anmeldeart an. Eine Apple-Dokumentation dieser Adresse für Fremdentwickler fand sich nicht.
- **Aktualität:** direkte Abfrage beim Server, das Intervall bestimmt das Dashboard. Einen Richtwert nennt Apple nicht.
- **Limits:** Anfragelimits sind nicht dokumentiert. Der `tsdav`-Autor vermutet bei gelegentlichen Fehlern ein Limit ([tsdav #95](https://github.com/natelindev/tsdav/issues/95)). Sparsam abfragen und Ergebnisse zwischenspeichern. Mengenlimits wie 100 Kalender und Listen oder 50.000 Einträge sind hier unkritisch ([Apple 103188](https://support.apple.com/en-us/103188)).
- **Umfang:** Nach dem Prinzip von CalDAV liefert der Server nur Kalender des iCloud-Kontos. Ein Google-Konto, das in der Kalender-App des iPhones eingebunden ist, muss über Google gelesen werden. Das ist eine Schlussfolgerung, kein Apple-Zitat.

#### Rechte bei iCloud

Apple beschreibt app-spezifische Passwörter als Zugang zu Informationen wie Mail, Kontakten und Kalendern und erwähnt keine Einschränkung auf Lesen oder auf Kalender ([Apple 102654](https://support.apple.com/en-us/102654)). „Nur lesend“ muss deshalb das Dashboard selbst sicherstellen. Möglichkeiten:

- Im Code nur lesende Aufrufe zulassen (`PROPFIND`, `REPORT`, `GET`) und das mit einem Test absichern.
- Strenger: ein zweites Apple-Konto anlegen, die Kalender dorthin mit „Read-Only“ privat freigeben ([Apple, Kalender teilen](https://support.apple.com/guide/icloud/share-a-calendar-mm6b1a9479/icloud)) und nur dessen Passwort auf dem Server ablegen. Auch Mail und Kontakte des Hauptkontos wären dann nicht betroffen. Ob freigegebene Kalender so über CalDAV erscheinen, ist nicht getestet.

### Öffentlicher Kalenderlink

- Lässt sich am iPhone oder auf iCloud.com einschalten; wer die URL hat, kann den Kalender mit einer passenden App abonnieren, aber nicht ändern ([Apple, iPhone](https://support.apple.com/guide/iphone/share-icloud-calendars-iph7613c4fb/ios)).
- Öffentlich schalten kann nur der Eigentümer ([Apple, iCloud.com](https://support.apple.com/guide/icloud/share-a-calendar-mm6b1a9479/icloud)). Kalender, die andere mit einem geteilt haben, fallen damit weg.
- Zur Aktualität und zu einem Zurücksetzen des Links fand sich keine Angabe.
- Für unkritische Kalender in Ordnung, für private Termine nicht zu empfehlen.

### OAuth bei Apple

- Apple nennt für unterstützte Drittanbieter-Apps eine Freigabe über das Apple-Konto ([Apple 121539](https://support.apple.com/en-us/121539)).
- Für Entwickler läuft nur ein Pilotprogramm mit Interessentenformular ([Forum 825772](https://developer.apple.com/forums/thread/825772)). Nötig ist ein bezahltes Entwicklerteam; ob reine Webdienste zugelassen werden, ließ Apple im Oktober 2026 offen ([Forum 850281](https://developer.apple.com/forums/thread/850281)).
- Für v1 keine Option, später aber einen Blick wert.

## Gibt es einen gemeinsamen Weg?

| Weg | Google | iCloud | Bewertung |
|---|---|---|---|
| CalDAV für beide | nur mit OAuth | app-spezifisches Passwort | Ein Protokoll, aber zwei Anmeldungen. Spart den OAuth-Aufwand nicht. |
| ICS für beide | geheime Adresse | nur öffentlicher Link | Am einfachsten, aber iCloud-Kalender wären für jeden mit Link lesbar. |
| API + CalDAV | OAuth, nur lesend | app-spezifisches Passwort | Zwei Anbindungen, dafür privat und gut dokumentiert. **Empfohlen.** |
| ICS + CalDAV | geheime Adresse | app-spezifisches Passwort | Zwei Abrufwege, ein Parser. **Einfachere Alternative.** |

CalDAV überträgt Termine im iCalendar-Format, also demselben Format wie ICS-Dateien ([RFC 4791](https://www.rfc-editor.org/rfc/rfc4791)). Ein Parser reicht daher für beides.

## Serientermine und Zeitzonen bei ICS und CalDAV

- ICS enthält Serien als Regel (`RRULE`) mit Ausnahmen (`EXDATE`) und geänderten Einzelterminen (`RECURRENCE-ID`) ([RFC 5545](https://www.rfc-editor.org/rfc/rfc5545)). Alle drei müssen berücksichtigt werden, sonst erscheinen abgesagte oder verschobene Termine falsch.
- CalDAV kennt `expand`: Der Server löst Serien auf und liefert Zeiten in UTC ([RFC 4791, Abschnitt 9.6.5](https://www.rfc-editor.org/rfc/rfc4791#section-9.6.5)). Ob iCloud das zuverlässig tut, ist nicht getestet. Sicherer ist das Auflösen im Dashboard.
- Zeiten ohne Zeitzone („floating“) gelten in der jeweiligen Ortszeit ([RFC 5545](https://www.rfc-editor.org/rfc/rfc5545)). Das Dashboard braucht dafür eine feste Anzeige-Zeitzone und darf sich nicht auf die Zeitzone des Docker-Containers verlassen.

## Bibliotheken

Versionen laut npm am 31.12.2026.

| Paket | Version | Zweck | Einschätzung |
|---|---|---|---|
| [`@googleapis/calendar`](https://github.com/googleapis/google-api-nodejs-client) | 20.2.0 (Nov. 2026) | Google Calendar API | Offizieller Client, kleiner als das Gesamtpaket `googleapis`. |
| [`tsdav`](https://github.com/natelindev/tsdav) | 2.5.3 (Dez. 2026) | CalDAV | Aktiv gepflegt, in TypeScript, mit Tests gegen Apple und Google. Frühere iCloud-Fehler durch HTTP-Header ([#238](https://github.com/natelindev/tsdav/issues/238)) gelten als behoben; Version festschreiben. |
| [`node-ical`](https://github.com/jens-maus/node-ical) | 0.28.0 (Dez. 2026) | ICS lesen | Aktiv gepflegt, mit Typen. `expandRecurringEvent()` berücksichtigt Ausnahmen, geänderte Termine und Sommerzeit. |
| [`ical.js`](https://github.com/kewisch/ical.js) | 2.2.1 (Aug. 2025) | ICS lesen | Solide Alternative, mehr Handarbeit beim Auflösen. |
| [`ts-ics`](https://github.com/Neuvernetzung/ts-ics) | 3.0.0 (Dez. 2026) | ICS lesen und schreiben | Aktiv, für reines Lesen kein klarer Vorteil. |
| [`rrule`](https://github.com/jkbrzt/rrule) | 2.8.1 (Nov. 2023) | Serienregeln | Seit 2023 keine neue npm-Version, nicht direkt einsetzen. |

## Nicht verifiziert

Ohne Zugangsdaten ließ sich Folgendes nicht prüfen:

- Wie schnell Änderungen in der geheimen iCal-Adresse von Google und im öffentlichen iCloud-Link erscheinen.
- Ob Refresh Tokens im Personal mode wirklich dauerhaft halten. Google schließt nur den 7-Tage-Ablauf ausdrücklich aus.
- Ob die Freigabe eines privaten Google-Kalenders an ein Dienstkonto heute problemlos funktioniert.
- Ob Google-CalDAV mit `calendar.readonly` funktioniert.
- Anfragelimits von iCloud-CalDAV, `expand` bei iCloud und das Verhalten geteilter Kalender dort, auch mit zweitem Apple-Konto.

Ein kurzer Test mit echten Konten vor der Umsetzung würde die wichtigsten Punkte klären.

## Offene Fragen für Issue #7

1. Liegen Termine tatsächlich in iCloud, oder zeigt die Apple-Kalender-App nur Google-Kalender an? Im zweiten Fall entfällt die iCloud-Anbindung.
2. Ist das Google-Konto privat oder ein Arbeits- bzw. Schulkonto? Dort kann ein Administrator Zugriffe sperren.
3. Welche Kalender sind von anderen geteilt?
4. Ist es akzeptabel, ein nicht auf Lesen beschränktes Apple-Passwort auf dem Heimserver abzulegen, oder soll ein zweites Apple-Konto dazwischen?
5. Wie erfährt man im Dashboard, dass eine Anmeldung abgelaufen ist, etwa nach einer Änderung des Apple-Passworts?
6. Woran werden doppelte Termine erkannt? Naheliegend ist die Termin-UID (`iCalUID` bei Google, `UID` in ICS), bei von Hand doppelt angelegten Terminen hilft sie aber nicht.
