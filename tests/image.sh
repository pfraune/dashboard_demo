#!/usr/bin/env bash
# Prüft das fertige Image so, wie es auf dem Server läuft: bash tests/image.sh <Image>
set -euo pipefail

# Git Bash unter Windows macht sonst aus dem Pfad / einen Windows-Pfad.
export MSYS_NO_PATHCONV=1

image=$1
name=dashboard-imagetest-$$
trap 'docker rm -fv "$name" >/dev/null 2>&1 || true' EXIT

# Was wie ein Entwicklungsmodus oder ein offener Port aussieht, darf im Image nichts bewirken.
docker run -d --name "$name" \
	-e DASHBOARD_KONTEN=ich@example.com \
	-e NODE_ENV=development -e DEV=true -e HOST=0.0.0.0 -e PORT=3000 \
	"$image" >/dev/null

# status <Methode> <Pfad> [Konto]: fragt über den Socket an und gibt den Status aus
status() {
	docker exec -i "$name" node - "$@" <<'JS'
const [methode, path, konto] = process.argv.slice(2);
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
			...(konto && { 'tailscale-user-login': konto })
		}
	},
	(antwort) => {
		console.log(antwort.statusCode);
		antwort.resume();
	}
);
anfrage.on('error', ({ code }) => console.log(code));
anfrage.end(methode === 'POST' ? 'titel=Zahnarzt&faellig=heute' : undefined);
JS
}

erwarte() {
	local erwartet=$1 ergebnis
	shift
	ergebnis=$(status "$@")
	if [ "$ergebnis" != "$erwartet" ]; then
		echo "FEHLER: $* ergab $ergebnis statt $erwartet" >&2
		docker logs "$name" >&2
		exit 1
	fi
	echo "ok: $* ergibt $ergebnis"
}

warte() {
	for _ in $(seq 50); do
		if [ "$(status GET / 2>/dev/null)" = 403 ]; then return; fi
		sleep 0.2
	done
	echo 'FEHLER: Das Dashboard antwortet nicht.' >&2
	docker logs "$name" >&2
	exit 1
}

warte

# Sonst liefe auf dem Server eine andere Version als in den Tests.
node_soll=v$(tr -d '[:space:]' < "$(dirname "$0")/../.node-version")
node_ist=$(docker exec "$name" node --version)
if [ "$node_ist" != "$node_soll" ]; then
	echo "FEHLER: Im Image läuft Node $node_ist, in .node-version steht $node_soll." >&2
	exit 1
fi
echo "ok: Node $node_ist wie in .node-version"

erwarte 403 GET /
erwarte 403 GET /__data.json
erwarte 403 GET / fremd@example.com
erwarte 200 GET / ich@example.com
erwarte 200 POST '/?/anlegen' ich@example.com

# 0A in der vierten Spalte heißt: wartet auf Verbindungen.
if docker exec "$name" cat /proc/net/tcp /proc/net/tcp6 | awk '$4 == "0A"' | grep -v '0B00007F:' | grep .; then
	echo 'FEHLER: Das Dashboard öffnet einen Port.' >&2
	exit 1
fi
echo 'ok: kein offener Port'

# Nach einem Absturz liegt der alte Socket noch da.
docker kill "$name" >/dev/null
docker start "$name" >/dev/null
warte
erwarte 200 GET / ich@example.com
