import { dev } from '$app/env';

/** Tailscale Serve setzt diese Kopfzeile selbst und entfernt mitgeschickte. Sie gilt nur, weil jede Anfrage über Serve kommt. */
const kontoangabe = 'tailscale-user-login';

const einheitlich = (konto: string) => konto.trim().toLowerCase();

const erlaubteKonten = () =>
	(process.env.DASHBOARD_KONTEN ?? '').split(',').map(einheitlich).filter(Boolean);

/**
 * Nennt den Grund, aus dem eine Anfrage abgelehnt wird. Ohne Grund ist sie erlaubt.
 * `dev` steht beim Bauen fest: Die Ausnahme für `npm run dev` ist in der gebauten Anwendung nicht mehr enthalten.
 */
export function ablehnung(kopfzeilen: Headers): string | undefined {
	if (dev) return;
	const konto = einheitlich(kopfzeilen.get(kontoangabe) ?? '');
	if (!konto) return 'Kein Zugang: Die Anfrage nennt kein Tailscale-Konto.';
	if (!erlaubteKonten().includes(konto)) {
		return `Kein Zugang: ${konto} steht nicht auf der Liste erlaubter Konten.`;
	}
}
