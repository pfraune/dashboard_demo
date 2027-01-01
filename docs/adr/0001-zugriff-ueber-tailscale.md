# Zugriff nur über Tailscale statt Cloudflare

Das Dashboard zeigt persönliche Termine und soll auch unterwegs erreichbar sein. Wir machen es nur im privaten Tailscale-Netz erreichbar, weil die Verbindung dort Ende-zu-Ende verschlüsselt ist. Cloudflare Tunnel mit Access war die ursprüngliche Wunschlösung, entschlüsselt den Verkehr aber beim Anbieter.

## Considered Options

- **Cloudflare Tunnel mit Access**: bräuchte keine App auf dem Handy, aber Cloudflare könnte die Inhalte technisch im Klartext lesen.
- **Reines WireGuard**: ebenfalls Ende-zu-Ende verschlüsselt und ohne Anbieter, aber aufwendiger und an Anschlüssen mit CGNAT oder DS-Lite oft nicht von außen erreichbar.

## Consequences

- Auf dem Handy muss die Tailscale-App laufen, sonst lädt das Dashboard nicht.
- Das Dashboard hat keine eigene Anmeldung. Es lässt nur Tailscale-Konten zu, die auf seiner Liste stehen, und darf deshalb nicht an Tailscale vorbei erreichbar sein.
- Im Container lauscht das Dashboard auf einem Unix-Socket statt auf einem Port. Tailscale reicht im Userspace-Modus jeden Port auf `127.0.0.1` ins Tailnet durch, dort ließe sich die Kontoangabe fälschen.
