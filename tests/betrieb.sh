#!/usr/bin/env bash
# Spielt Aktualisieren und Zurückkehren mit echten Versionen durch: bash tests/betrieb.sh <Image>
# Unter Linux als root, wie auf dem Server: Der Ordner `daten` gehört dort dem Benutzer aus dem Container.
set -euo pipefail

# Git Bash unter Windows macht sonst aus Pfaden im Container Windows-Pfade.
export MSYS_NO_PATHCONV=1

image=$1
repo=$(cd "$(dirname "$0")/.." && pwd)
ordner=$(mktemp -d)
export COMPOSE_PROJECT_NAME=dashboard-betriebstest-$$
registry=$COMPOSE_PROJECT_NAME-registry

aufraeumen() {
	(cd "$ordner/einstellungen" && docker compose down -v) >/dev/null 2>&1 || true
	docker rm -fv "$registry" >/dev/null 2>&1 || true
	docker images --format '{{.Repository}}:{{.Tag}}' | grep "^${quelle:-entfällt}/" | xargs -r docker rmi -f >/dev/null 2>&1 || true
	docker rmi -f "$COMPOSE_PROJECT_NAME-bau" "$COMPOSE_PROJECT_NAME-defekt" >/dev/null 2>&1 || true
	rm -rf "$ordner"
}
trap aufraeumen EXIT

fehler() {
	echo "FEHLER: $*" >&2
	(cd "$ordner/einstellungen" && docker compose logs --tail 30 dashboard) >&2 || true
	exit 1
}

# Version 2 ist dasselbe Dashboard mit einer weiteren Strukturänderung.
mkdir "$ordner/bau"
(cd "$repo" && cp -r Dockerfile .dockerignore package.json package-lock.json .npmrc vite.config.ts tsconfig.json src static "$ordner/bau/")
echo 'ALTER TABLE aufgabe ADD COLUMN probe TEXT;' > "$ordner/bau/src/lib/server/migrationen/9999-probe.sql"
(cd "$ordner/bau" && docker build -q -t "$COMPOSE_PROJECT_NAME-bau" . >/dev/null) &
bau=$!

# Den Port selbst wählen: Vergibt ihn Docker Desktop, erreicht Docker die Registry darunter nicht.
port=$((20000 + RANDOM % 10000))
quelle=127.0.0.1:$port
docker run -d --name "$registry" -p "$quelle:5000" registry:3 >/dev/null
for _ in $(seq 50); do
	curl -fso /dev/null "http://$quelle/v2/" && break
	sleep 0.2
done

# veroeffentliche <Version> <Ausgangsimage>: wie GitHub Actions nach einem Merge
veroeffentliche() {
	printf 'FROM %s\n' "$2" | docker build -q --label "org.opencontainers.image.version=$1" -t "$quelle/dashboard:$1" - >/dev/null
	docker tag "$quelle/dashboard:$1" "$quelle/dashboard:aktuell"
	docker push -q "$quelle/dashboard:$1" >/dev/null
	docker push -q "$quelle/dashboard:aktuell" >/dev/null
}

# Ein Stellvertreter für Tailscale, das hier niemand anmelden kann.
veroeffentliche_tailscale() {
	printf 'FROM %s\nLABEL stand=%s\nCMD ["sleep", "infinity"]\n' "$image" "$1" |
		docker build -q -t "$quelle/tailscale:stable" - >/dev/null
	docker push -q "$quelle/tailscale:stable" >/dev/null
}

mkdir -p "$ordner/einstellungen" "$ordner/daten" "$ordner/zugangsdaten/tailscale"
if [ "$(id -u)" = 0 ]; then chown 1000:1000 "$ordner/daten"; fi
sed -e "s|ghcr.io/pfraune/|$quelle/|" -e "s|tailscale/tailscale:|$quelle/tailscale:|" \
	"$repo/betrieb/compose.yaml" > "$ordner/einstellungen/compose.yaml"
cp "$repo/betrieb/dashboard.sh" "$ordner/einstellungen/"
printf 'DASHBOARD_VERSION=1-1\nDASHBOARD_KONTEN=ich@example.com\n' > "$ordner/einstellungen/.env"
cd "$ordner/einstellungen"

# anfrage <Methode> <Pfad> [Formulardaten]: fragt das laufende Dashboard über den Socket und gibt die Antwort aus
anfrage() {
	docker compose exec -T dashboard node - "$@" <<'JS'
const [methode, path, daten] = process.argv.slice(2);
const anfrage = require('node:http').request(
	{
		socketPath: process.env.SOCKET_PATH,
		method: methode,
		path,
		headers: {
			'x-forwarded-host': 'start.beispiel.ts.net',
			'x-forwarded-proto': 'https',
			origin: 'https://start.beispiel.ts.net',
			'content-type': 'application/x-www-form-urlencoded',
			'tailscale-user-login': 'ich@example.com'
		}
	},
	(antwort) => {
		if (antwort.statusCode >= 400) process.exitCode = 1;
		antwort.pipe(process.stdout);
	}
);
anfrage.on('error', () => (process.exitCode = 1));
anfrage.end(daten);
JS
}

lege_an() { anfrage POST '/?/anlegen' "titel=$1&faellig=heute" >/dev/null || fehler "„$1“ ließ sich nicht anlegen."; }
zeigt() { anfrage GET / | grep -q "$1"; }
pruefe_version() {
	local laeuft
	laeuft=$(docker inspect --format '{{.Config.Image}}' "$(docker compose ps -q dashboard)")
	[ "$laeuft" = "$quelle/dashboard:$1" ] || fehler "Es läuft $laeuft statt Version $1."
	anfrage GET / >/dev/null || fehler "Version $1 antwortet nicht."
}
tailscale_stand() { docker inspect --format '{{.Config.Labels.stand}}' "$(docker compose ps -q tailscale)"; }

veroeffentliche 1-1 "$image"
veroeffentliche_tailscale alt
docker compose up -d --quiet-pull
for _ in $(seq 50); do
	anfrage GET / >/dev/null 2>&1 && break
	sleep 0.2
done
pruefe_version 1-1
lege_an VorDemUpdate

if ausgabe=$(bash dashboard.sh zurueckkehren <<< ja 2>&1); then fehler 'Ohne Update gibt es nichts zum Zurückkehren.'; fi
grep -q 'keine Sicherung' <<< "$ausgabe" || fehler 'Ohne Update nennt das Zurückkehren keinen Grund.'
echo 'ok: Ohne Update nennt das Zurückkehren den Grund'

wait "$bau" || fehler 'Version 2 ließ sich nicht bauen.'
veroeffentliche 2-1 "$COMPOSE_PROJECT_NAME-bau"
veroeffentliche_tailscale neu

# Ein Ordner an der Stelle der Sicherung lässt sie scheitern.
mkdir "$ordner/daten/sicherung.db"
if bash dashboard.sh aktualisieren; then fehler 'Trotz gescheiterter Sicherung wurde aktualisiert.'; fi
rmdir "$ordner/daten/sicherung.db"
pruefe_version 1-1
[ "$(tailscale_stand)" = alt ] || fehler 'Trotz gescheiterter Sicherung wurde Tailscale aktualisiert.'
grep -qx DASHBOARD_VERSION=1-1 .env || fehler 'Trotz gescheiterter Sicherung steht die neue Version in .env.'
echo 'ok: Ohne Sicherung läuft die alte Version weiter'

bash dashboard.sh aktualisieren || fehler 'Das Aktualisieren ist gescheitert.'
pruefe_version 2-1
zeigt VorDemUpdate || fehler 'Nach dem Update fehlt ein Eintrag.'
[ "$(tailscale_stand)" = neu ] || fehler 'Tailscale wurde nicht aktualisiert.'
echo 'ok: Aktualisieren bringt Dashboard und Tailscale auf den neuen Stand'

lege_an NachDemUpdate
if ausgabe=$(bash dashboard.sh zurueckkehren <<< nein); then fehler 'Ohne Bestätigung darf das Zurückkehren nicht gelingen.'; fi
grep -q 'verloren' <<< "$ausgabe" || fehler 'Der Hinweis auf verlorene Einträge fehlt.'
pruefe_version 2-1
zeigt NachDemUpdate || fehler 'Ohne Bestätigung ging ein Eintrag verloren.'
echo 'ok: Zurückkehren warnt und verlangt eine Bestätigung'

bash dashboard.sh zurueckkehren <<< ja || fehler 'Das Zurückkehren ist gescheitert.'
pruefe_version 1-1
zeigt VorDemUpdate || fehler 'Nach dem Zurückkehren fehlt ein Eintrag von vor dem Update.'
if zeigt NachDemUpdate; then fehler 'Nach dem Zurückkehren ist nicht die Sicherung eingespielt.'; fi
lege_an NachDemZurueckkehren
echo 'ok: Zurückkehren stellt Version und Sicherung von vor dem Update her'

# Dieselbe Version unter neuen Nummern genügt, um die Sicherungen zu zählen.
for version in 2-1 3-1 4-1 5-1; do
	veroeffentliche "$version" "$COMPOSE_PROJECT_NAME-bau"
	bash dashboard.sh aktualisieren >/dev/null || fehler "Das Aktualisieren auf $version ist gescheitert."
done
bash dashboard.sh aktualisieren || fehler 'Das Aktualisieren ohne neue Version ist gescheitert.'
veroeffentliche 4-1 "$COMPOSE_PROJECT_NAME-bau"
bash dashboard.sh aktualisieren || fehler 'Das Aktualisieren bei einer älteren Version ist gescheitert.'
pruefe_version 5-1
echo 'ok: Aktualisieren führt nie zu einer älteren Version'
versionen=$(ls "$ordner/sicherungen" | sed 's/.*_//' | xargs)
[ "$versionen" = '2-1.db 3-1.db 4-1.db' ] || fehler "Es bleiben die falschen Sicherungen: $versionen"
echo 'ok: Die letzten drei Sicherungen bleiben, ohne neue Version kommt keine dazu'

# Eine Version, die nicht startet, ist der wichtigste Grund zum Zurückkehren.
printf 'FROM %s\nCMD ["false"]\n' "$COMPOSE_PROJECT_NAME-bau" | docker build -q -t "$COMPOSE_PROJECT_NAME-defekt" - >/dev/null
veroeffentliche 6-1 "$COMPOSE_PROJECT_NAME-defekt"
if bash dashboard.sh aktualisieren; then fehler 'Eine defekte Version gilt als gestartet.'; fi
if bash dashboard.sh aktualisieren; then fehler 'Beim zweiten Mal gilt die defekte Version als gestartet.'; fi
bash dashboard.sh zurueckkehren <<< ja || fehler 'Von der defekten Version führt kein Weg zurück.'
pruefe_version 5-1
zeigt NachDemZurueckkehren || fehler 'Nach der defekten Version fehlt ein Eintrag.'
echo 'ok: Auch von einer defekten Version geht es zurück'
