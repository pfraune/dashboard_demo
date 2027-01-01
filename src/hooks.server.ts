import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { datenbank } from '#lib/server/datenbank.ts';
import { ablehnung } from '#lib/server/zugang.ts';

// Öffnet die Datenbank schon beim Start, damit Fehler in der Struktur nicht erst beim ersten Aufruf auffallen.
export const init: ServerInit = () => {
	datenbank();
};

// Läuft vor jeder Seite, jedem Datenabruf und jedem Speichern. Nur Skripte, Schrift, Symbole und Manifest liefert
// der Server vorher aus. Sie enthalten nichts Persönliches und stehen ohnehin im öffentlichen Repo.
export const handle: Handle = ({ event, resolve }) => {
	const grund = ablehnung(event.request.headers);
	if (!grund) return resolve(event);
	return new Response(grund, {
		status: 403,
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
	});
};
