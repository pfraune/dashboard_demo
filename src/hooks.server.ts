import type { ServerInit } from '@sveltejs/kit/hooks';
import { datenbank } from '#lib/server/datenbank.ts';

// Öffnet die Datenbank schon beim Start, damit Fehler in der Struktur nicht erst beim ersten Aufruf auffallen.
export const init: ServerInit = () => {
	datenbank();
};
