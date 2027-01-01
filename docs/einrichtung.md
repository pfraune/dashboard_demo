# Einrichtung auf dem Server

Startet das Dashboard zusammen mit Tailscale auf AlmaLinux. Gebraucht werden ein Google-Konto, ein iPhone und ein Zugang zum Server mit `sudo`. Warum Tailscale, steht in [ADR 0001](adr/0001-zugriff-ueber-tailscale.md).

## 1. Privates Paket auf GitHub anlegen (einmalig)

Das Repo ist öffentlich. Würde GitHub Actions das Paket selbst anlegen, wäre auch das Image öffentlich. Deshalb entsteht es einmal von Hand, auf einem Rechner mit Docker und `gh`. Die Befehle laufen in Git Bash:

```sh
gh auth refresh -h github.com -s write:packages
gh auth status
```

Den Code im Browser bestätigen und warten, bis das Terminal den Abschluss meldet. Bei „Token scopes“ muss `write:packages` stehen, erst dann weiter:

```sh
gh auth token | docker login ghcr.io -u pfraune --password-stdin
docker pull busybox
docker tag busybox ghcr.io/pfraune/dashboard:platzhalter
docker push ghcr.io/pfraune/dashboard:platzhalter
```

Dann auf GitHub unter **Profil → Packages → dashboard → Package settings**:

1. Unten bei „Danger Zone“ muss als Sichtbarkeit **Private** stehen.
2. Unter **Manage Actions access** das Repo `dashboard_demo` hinzufügen und die Rolle von **Read** auf **Write** umstellen.
3. Das Paket **nicht** über „Connect repository“ mit dem Repo verbinden. Es könnte dessen Leserechte erben, und die hat bei einem öffentlichen Repo jeder.

Ab jetzt veröffentlicht jeder erfolgreiche Lauf auf `main` ein Image. Ist er schon vorher gescheitert, auf GitHub **Re-run failed jobs** wählen. Die Version, z. B. `42-1`, steht in der Zusammenfassung des Laufs und beim Paket.

## 2. Tailscale vorbereiten

1. Auf <https://login.tailscale.com> mit dem Google-Konto anmelden.
2. Unter **DNS** MagicDNS und **HTTPS Certificates** einschalten. Der Name des Tailnets steht danach in einem öffentlichen Verzeichnis, deshalb vorher prüfen, dass er nichts Persönliches verrät.
3. Auf dem iPhone die Tailscale-App installieren, mit demselben Konto anmelden und **VPN On Demand** für WLAN und Mobilfunk einschalten. Das iPhone darf keinen Tag bekommen, sonst fehlt die Kontoangabe.

## 3. Docker installieren

Zeigt `rpm -q docker-ce docker-compose-plugin` beide Pakete an, ist Docker schon da. Dann die Befehle überspringen und nur prüfen, dass `systemctl is-enabled docker` `enabled` ausgibt.

```sh
sudo dnf -y install dnf-plugins-core
sudo dnf config-manager --add-repo https://download.docker.com/linux/rhel/docker-ce.repo
sudo dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo systemctl enable --now docker
```

Meldet `dnf` einen Konflikt mit `podman` oder `runc`, diese zuerst mit `sudo dnf remove podman runc` entfernen, falls nichts anderes auf dem Server sie braucht.

`enable` sorgt dafür, dass nach einem Neustart des Servers alles von selbst startet.

SELinux bleibt eingeschaltet, `getenforce` zeigt `Enforcing`. Mehr ist nicht nötig.

Auf einem Server nur für das Dashboard kann SELinux zusätzlich die Container voneinander und vom Server trennen. Dafür in `/etc/docker/daemon.json` `{ "selinux-enabled": true }` eintragen und `sudo systemctl restart docker` ausführen. Laufen dort schon andere Container, diese Einstellung weglassen: Ohne Freigabe mit `:z` oder `:Z` kämen sie nicht mehr an ihre Ordner. Erprobt ist die Einrichtung bisher nur ohne sie.

## 4. Ordner anlegen

```sh
sudo mkdir -p /opt/dashboard/{einstellungen,daten,zugangsdaten/tailscale}
sudo chown 1000:1000 /opt/dashboard/daten
sudo chmod 700 /opt/dashboard/{einstellungen,daten,zugangsdaten}
```

| Ordner          | Inhalt                                                     |
| --------------- | ---------------------------------------------------------- |
| `einstellungen` | `compose.yaml`, `dashboard.sh` und `.env`                  |
| `daten`         | Datenbank. Sie gehört dem Benutzer 1000 aus dem Container. |
| `zugangsdaten`  | Anmeldung des Servers bei Tailscale                        |
| `sicherungen`   | Sicherungen vor Updates, entsteht beim ersten Update       |

## 5. Einstellungen eintragen

```sh
sudo -i
cd /opt/dashboard/einstellungen
quelle=https://raw.githubusercontent.com/pfraune/dashboard_demo/main/betrieb
curl -fsSo compose.yaml $quelle/compose.yaml
curl -fsSo dashboard.sh $quelle/dashboard.sh
curl -fsSo .env $quelle/env.beispiel
vi .env
```

In `.env` die Version aus Schritt 1 und das Tailscale-Konto eintragen, also die Google-Adresse. Ohne Konto kommt niemand hinein. Der Gerätename steht in einem öffentlichen Verzeichnis, deshalb neutral lassen.

## 6. Bei GitHub anmelden

Unter <https://github.com/settings/tokens> ein Token (classic) anlegen, das nur das Recht `read:packages` hat. Dann weiter als root:

```sh
docker login ghcr.io -u pfraune
```

Als Passwort das Token einfügen, es bleibt dabei unsichtbar. Docker legt es unverschlüsselt in `/root/.docker/config.json` ab, deshalb nur das Leserecht.

## 7. Starten

```sh
docker compose up -d
docker compose logs -f tailscale
```

Im Protokoll erscheint ein Link `https://login.tailscale.com/a/…`. Ihn öffnen und den Server mit dem eigenen Konto anmelden. Strg+C beendet nur die Anzeige. Danach in der [Geräteliste](https://login.tailscale.com/admin/machines) beim Server **Disable key expiry** wählen, sonst ist das Dashboard nach einigen Monaten nicht mehr erreichbar.

## 8. Prüfen

1. Auf dem iPhone `https://start.<tailnet>.ts.net` öffnen. Die genaue Adresse steht in der Geräteliste. Der erste Aufruf dauert etwas, weil das Zertifikat erst ausgestellt wird.
2. In Safari **Teilen → Zum Home-Bildschirm** wählen. Das Dashboard öffnet sich von dort mit eigenem Symbol und ohne Browserleiste.
3. Das WLAN ausschalten. Über Mobilfunk muss sich das Dashboard unter derselben Adresse öffnen.
4. `docker compose ps` darf in der Spalte `PORTS` nichts anzeigen.
5. Im WLAN **VPN On Demand** und Tailscale ausschalten. Das Dashboard darf nicht mehr laden. Danach beides wieder einschalten.
6. Den Server neu starten. Kurz danach muss das Dashboard ohne weiteres Zutun wieder da sein. Andere Container starten nur dann von selbst, wenn dieser Befehl bei ihnen `unless-stopped` oder `always` zeigt:

   ```sh
   docker inspect $(docker ps -q) --format '{{.Name}}  {{.HostConfig.RestartPolicy.Name}}'
   ```

## Aktualisieren

```sh
sudo bash /opt/dashboard/einstellungen/dashboard.sh aktualisieren
```

Der Befehl sichert zuerst die Datenbank, holt dann die neueste Version von Dashboard und Tailscale und startet neu. Schlägt die Sicherung oder das Herunterladen fehl, bricht er ab und die alte Version läuft weiter. Die installierte Version trägt er in `.env` ein.

Die letzten drei Sicherungen vor Updates bleiben unverschlüsselt in `/opt/dashboard/sicherungen`. Der Dateiname nennt den Zeitpunkt in UTC und die Version, zu der die Sicherung gehört.

Fehlt `dashboard.sh` auf dem Server, weil er vorher eingerichtet wurde, einmalig holen. Der Ordner ist nur für root lesbar, deshalb zuerst `sudo -i`:

```sh
sudo -i
cd /opt/dashboard/einstellungen
curl -fsSo dashboard.sh https://raw.githubusercontent.com/pfraune/dashboard_demo/main/betrieb/dashboard.sh
```

## Zur vorherigen Version zurückkehren

Macht ein Update Probleme:

```sh
sudo bash /opt/dashboard/einstellungen/dashboard.sh zurueckkehren
```

Der Befehl stellt die Version vor dem letzten Update samt der Sicherung von damals her. **Alles, was seitdem eingetragen oder geändert wurde, geht endgültig verloren.** Deshalb nennt er vorher Version und Zeitpunkt und macht erst nach der Eingabe `ja` weiter.

Die Sicherung ist danach verbraucht. Ein weiteres Zurückkehren führt zur Version davor, solange es noch eine Sicherung gibt. Tailscale bleibt auf dem neuen Stand. Das nächste Aktualisieren installiert wieder die neueste Version, also erst ausführen, wenn der Fehler behoben ist.

## Wenn etwas nicht klappt

| Anzeige                                               | Ursache                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| „Kein Zugang: … steht nicht auf der Liste“            | Das genannte Konto in `.env` bei `DASHBOARD_KONTEN` eintragen, dann `docker compose up -d` |
| „Kein Zugang: Die Anfrage nennt kein Tailscale-Konto“ | Das aufrufende Gerät hat einen Tag. Ihn in der Geräteliste entfernen.                       |
| Seite lädt nicht                                      | Ist Tailscale auf dem iPhone verbunden? Sonst `docker compose logs tailscale` ansehen.     |
| 502                                                   | Das Dashboard läuft nicht. `docker compose logs dashboard` nennt den Grund.                |
| `unable to open database file` im Protokoll           | Der Ordner `daten` gehört nicht dem Benutzer 1000, siehe Schritt 4.                        |
