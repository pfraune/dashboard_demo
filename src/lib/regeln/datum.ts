/** Ein reines Datum ohne Uhrzeit, geschrieben als JJJJ-MM-TT. Lässt sich als Text vergleichen. */
export type Tag = string;

/** Prüft, ob der Text ein Datum ist, das es im Kalender gibt. */
export function istTag(text: string): text is Tag {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
	const datum = new Date(`${text}T00:00:00Z`);
	// Je nach Umgebung wird aus dem 31. April sonst stillschweigend der 1. Mai.
	return !Number.isNaN(datum.getTime()) && datum.toISOString().startsWith(text);
}

const berlin = new Intl.DateTimeFormat('en-CA', {
	timeZone: 'Europe/Berlin',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

export function tagInBerlin(zeitpunkt: Date): Tag {
	const teile = Object.fromEntries(
		berlin.formatToParts(zeitpunkt).map(({ type, value }) => [type, value])
	);
	return `${teile.year}-${teile.month}-${teile.day}`;
}

// Reine Daten werden in UTC gerechnet, dort hat jeder Tag 24 Stunden.
export function tageSpaeter(tag: Tag, anzahl: number): Tag {
	const datum = new Date(`${tag}T00:00:00Z`);
	datum.setUTCDate(datum.getUTCDate() + anzahl);
	return datum.toISOString().slice(0, 10);
}

export function tageZwischen(von: Tag, bis: Tag): number {
	return (Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 86_400_000;
}

/** Fehlt der Tag im Zielmonat, gilt dessen letzter Tag. */
export function monateSpaeter(tag: Tag, anzahl: number): Tag {
	const datum = new Date(`${tag}T00:00:00Z`);
	const tagImMonat = datum.getUTCDate();
	// Erst auf den Monatsersten, sonst wird aus dem 31. Februar der 3. März.
	datum.setUTCDate(1);
	datum.setUTCMonth(datum.getUTCMonth() + anzahl + 1, 0);
	datum.setUTCDate(Math.min(tagImMonat, datum.getUTCDate()));
	return datum.toISOString().slice(0, 10);
}

/** Zählt nur Jahr und Monat: Vom 31. Januar bis zum 1. Februar ist es ein Monat. */
export function monateZwischen(von: Tag, bis: Tag): number {
	const monate = (tag: Tag) => Number(tag.slice(0, 4)) * 12 + Number(tag.slice(5, 7));
	return monate(bis) - monate(von);
}
