#!/usr/bin/env bash
# Aktualisiert das Dashboard oder kehrt zur vorherigen Version zurück. Liegt auf dem Server in /opt/dashboard/einstellungen, siehe docs/einrichtung.md.
set -euo pipefail

cd "$(dirname "$0")"
daten=../daten
sicherungen=../sicherungen
hilfe='Den Grund nennt: docker compose logs dashboard. Zurück geht es mit: bash dashboard.sh zurueckkehren'

fehler() {
	echo "FEHLER: $*" >&2
	exit 1
}

dashboard_image() {
	local image
	image=$(docker compose config --images dashboard | grep '/dashboard:')
	echo "${image%:*}"
}
# Neueste zuerst. Der Name nennt Zeitpunkt und Version.
alle_sicherungen() {
	[ ! -d "$sicherungen" ] || find "$sicherungen" -name '*_*.db' | sort -r
}
installierte_version() { sed -n 's/^DASHBOARD_VERSION=//p' .env; }
trage_version_ein() { sed -i "s/^DASHBOARD_VERSION=.*/DASHBOARD_VERSION=$1/" .env; }

# Ein eigener Container statt `exec`: So gelingt die Sicherung auch, wenn das Dashboard gerade nicht läuft.
# Das Skript kommt von hier und nicht aus dem Image, damit es auch mit älteren Versionen geht.
sichere() {
	docker compose run --rm --no-deps -T dashboard node - <<'JS'
const Database = require('better-sqlite3');
const db = new Database(process.env.DASHBOARD_DATENBANK, { fileMustExist: true });
db.backup('/daten/sicherung.db').then(
	() => db.close(),
	(fehler) => {
		console.error(fehler.message);
		process.exit(1);
	}
);
JS
}

# Auch eine Ablehnung ist eine Antwort. Ohne sie liefe ein Dashboard, das immer wieder abstürzt, als gestartet durch.
antwortet() {
	docker compose exec -T dashboard node - <<'JS' >/dev/null 2>&1
require('node:http')
	.get({ socketPath: process.env.SOCKET_PATH, timeout: 2000 }, () => process.exit(0))
	.on('timeout', () => process.exit(1))
	.on('error', () => process.exit(1));
JS
}

warte_auf_start() {
	local ende=$((SECONDS + 30)) abstuerze
	until antwortet; do
		abstuerze=$(docker inspect --format '{{.RestartCount}}' "$(docker compose ps -aq dashboard)")
		[ "$SECONDS" -lt "$ende" ] && [ "$abstuerze" -lt 3 ] || return 1
		sleep 1
	done
}

aktualisiere() {
	local alt neu image
	alt=$(installierte_version)
	[ -n "$alt" ] || fehler 'In der Datei .env fehlt DASHBOARD_VERSION.'

	echo 'Sichere die Datenbank …'
	sichere || fehler "Die Sicherung ist gescheitert. Version $alt bleibt in Betrieb."

	echo 'Hole die neuen Images …'
	image=$(dashboard_image)
	docker pull -q "$image:aktuell" >/dev/null
	neu=$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$image:aktuell")
	[ -n "$neu" ] || fehler "$image:aktuell nennt keine Version."
	docker pull -q "$image:$neu" >/dev/null
	docker compose pull -q tailscale

	# `aktuell` kann auch hinter einer von Hand eingetragenen Version liegen. Zurück geht es nur mit Sicherung.
	if [ "$(printf '%s\n' "$alt" "$neu" | sort -V | tail -n 1)" = "$alt" ]; then
		# Keine Sicherung behalten: Sonst führte das Zurückkehren zur selben Version.
		rm "$daten/sicherung.db"
		{ docker compose up -d && warte_auf_start; } || fehler "Version $alt ist die neueste, antwortet aber nicht. $hilfe"
		echo "Version $alt ist schon die neueste. Tailscale ist auf dem neuen Stand."
		return
	fi

	# Der Name nennt die Version, zu der die Sicherung passt. UTC, damit die Zeitumstellung die Reihenfolge nicht stört.
	(umask 077 && mkdir -p "$sicherungen")
	mv "$daten/sicherung.db" "$sicherungen/$(date -u +%Y-%m-%dT%H-%M-%SZ)_$alt.db"
	trage_version_ein "$neu"
	alle_sicherungen | tail -n +4 | xargs -r rm
	{ docker compose up -d && warte_auf_start; } ||
		fehler "Version $neu antwortet nicht. $hilfe"
	echo "Fertig: Version $neu läuft."
}

kehre_zurueck() {
	local sicherung version image antwort
	# Nach einer Unterbrechung kann noch eine Sicherung zur installierten Version daliegen. Sie führt nicht zurück.
	sicherung=$(alle_sicherungen | sed "/_$(installierte_version)\.db\$/d" | head -n 1)
	[ -n "$sicherung" ] || fehler 'Es gibt keine Sicherung von vor einem Update.'
	version=${sicherung##*_}
	version=${version%.db}

	echo "Zurück von Version $(installierte_version) zu Version $version mit der Sicherung vom $(date -r "$sicherung" '+%d.%m.%Y, %H:%M Uhr')."
	echo 'Alles, was seitdem eingetragen oder geändert wurde, geht endgültig verloren.'
	echo 'Zum Bestätigen „ja“ eingeben:'
	read -r antwort || true
	[ "$antwort" = ja ] || fehler 'Abgebrochen, es wurde nichts geändert.'

	# Alles, was scheitern kann, geschieht vor dem Anhalten.
	image=$(dashboard_image):$version
	docker image inspect "$image" >/dev/null 2>&1 || docker pull -q "$image" >/dev/null
	cp "$sicherung" "$daten/dashboard.db.neu"
	chown --reference="$daten" "$daten/dashboard.db.neu"

	docker compose stop dashboard
	# Reste der neueren Datenbank würde SQLite sonst in die Sicherung einspielen.
	rm -f "$daten/dashboard.db-wal" "$daten/dashboard.db-shm"
	mv "$daten/dashboard.db.neu" "$daten/dashboard.db"
	trage_version_ein "$version"
	docker compose up -d
	warte_auf_start || fehler "Version $version antwortet nicht. Den Grund nennt: docker compose logs dashboard"
	# Erst jetzt ist sie verbraucht. Das nächste Zurückkehren führt zur Version davor.
	rm "$sicherung"
	echo "Fertig: Version $version läuft."
}

case ${1:-} in
aktualisieren) aktualisiere ;;
zurueckkehren) kehre_zurueck ;;
*) fehler 'Aufruf: bash dashboard.sh aktualisieren | zurueckkehren' ;;
esac
