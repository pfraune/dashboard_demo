import { tageSpaeter, type Tag } from '#lib/regeln/datum.ts';

const format = (optionen: Intl.DateTimeFormatOptions) => {
	const ausgabe = new Intl.DateTimeFormat('de-DE', { ...optionen, timeZone: 'UTC' });
	return (tag: Tag) => ausgabe.format(new Date(`${tag}T00:00:00Z`));
};

/** z. B. „1. Januar“ */
export const tagUndMonat = format({ day: 'numeric', month: 'long' });

const kurzesDatum = format({ weekday: 'short', day: 'numeric', month: 'short' });

/** „heute“, „morgen“ oder ein kurzes Datum wie „Fr., 8. Jan.“ */
export function datumAus(tag: Tag, heute: Tag): string {
	if (tag === heute) return 'heute';
	if (tag === tageSpaeter(heute, 1)) return 'morgen';
	return kurzesDatum(tag);
}
