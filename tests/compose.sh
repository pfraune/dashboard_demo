#!/usr/bin/env bash
# Prüft, was Docker aus der Compose-Datei macht: bash tests/compose.sh <Image> [Compose-Datei]
# Die Container werden nur angelegt, nicht gestartet. `docker compose config` genügt nicht: Es zeigt auch Angaben,
# die Compose danach still weglässt.
set -euo pipefail

image=$1
datei=${2:-$(dirname "$0")/../betrieb/compose.yaml}
ordner=$(mktemp -d)
mkdir -p "$ordner/einstellungen" "$ordner/daten" "$ordner/zugangsdaten/tailscale"
cp "$datei" "$ordner/einstellungen/compose.yaml"
cd "$ordner/einstellungen"
printf 'services:\n  dashboard:\n    image: %s\n' "$image" > test.yaml

export DASHBOARD_VERSION=test
compose() { docker compose -p "dashboard-composetest-$$" -f compose.yaml -f test.yaml "$@"; }
trap 'compose down -v >/dev/null 2>&1 || true; cd /; rm -rf "$ordner"' EXIT

fehler() {
	echo "FEHLER: $*" >&2
	exit 1
}

# angabe <Dienst> <Vorlage>: liest eine Einstellung des angelegten Containers
angabe() {
	local container
	container=$(compose ps -aq "$1")
	[ -n "$container" ] || fehler "Der Container $1 fehlt."
	docker inspect --format "$2" "$container"
}

compose create --quiet-pull

pruefe_ordner() {
	angabe "$1" '{{range .HostConfig.Binds}}{{println .}}{{end}}' | grep -Eq ":$2:([a-z]+,)*Z(,|\$)" ||
		fehler "$1: Der Ordner $2 ist für SELinux nicht freigegeben (Z fehlt)."
	echo "ok: $1 darf $2 unter SELinux benutzen"
}
pruefe_ordner dashboard /daten
pruefe_ordner tailscale /zugangsdaten

for dienst in dashboard tailscale; do
	ports=$(angabe "$dienst" '{{len .HostConfig.PortBindings}} {{.HostConfig.PublishAllPorts}}')
	[ "$ports" = '0 false' ] || fehler "$dienst veröffentlicht einen Port."
	netz=$(angabe "$dienst" '{{.HostConfig.NetworkMode}}')
	[ "$netz" != host ] || fehler "$dienst benutzt das Netz des Servers."
	echo "ok: $dienst veröffentlicht keinen Port"
done

kennung=$(angabe dashboard '{{json .HostConfig.SecurityOpt}}')
case $kennung in *label=level:*) ;; *) fehler "dashboard hat keine SELinux-Kennung." ;; esac
[ "$kennung" = "$(angabe tailscale '{{json .HostConfig.SecurityOpt}}')" ] ||
	fehler 'Die SELinux-Kennungen unterscheiden sich, Tailscale könnte den Socket nicht öffnen.'
echo 'ok: beide Container haben dieselbe SELinux-Kennung'
