import { tageSpaeter, tageZwischen, type Tag } from '#lib/regeln/datum.ts';
import { einheiten, type Rhythmus } from '#lib/regeln/hausarbeiten.ts';

const format = (optionen: Intl.DateTimeFormatOptions) => {
	const ausgabe = new Intl.DateTimeFormat('de-DE', { ...optionen, timeZone: 'UTC' });
	return (tag: Tag) => ausgabe.format(new Date(`${tag}T00:00:00Z`));
};

/** z. B. „1. Januar“ */
export const tagUndMonat = format({ day: 'numeric', month: 'long' });

const wochentag = format({ weekday: 'long' });

const kurzesDatum = format({ weekday: 'short', day: 'numeric', month: 'short' });
const datumMitJahr = format({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** „heute“, „morgen“ oder ein kurzes Datum wie „Fr., 8. Jan.“, in anderen Jahren mit Jahreszahl */
export function datumAus(tag: Tag, heute: Tag): string {
	if (tag === heute) return 'heute';
	if (tag === tageSpaeter(heute, 1)) return 'morgen';
	return tag.slice(0, 4) === heute.slice(0, 4) ? kurzesDatum(tag) : datumMitJahr(tag);
}

/** z. B. „überfällig seit gestern“ oder „überfällig seit 3 Tagen“ */
export function ueberfaelligSeit(tag: Tag, heute: Tag): string {
	const tage = tageZwischen(tag, heute);
	return `überfällig seit ${tage === 1 ? 'gestern' : `${tage} Tagen`}`;
}

/** z. B. „jeden Samstag“ oder „alle 3 Monate“ */
export function rhythmustext({ start, anzahl, einheit }: Rhythmus): string {
	if (anzahl > 1) return `alle ${anzahl} ${einheiten[einheit]}`;
	return { tage: 'jeden Tag', wochen: `jeden ${wochentag(start)}`, monate: 'jeden Monat' }[einheit];
}
