import { tageSpaeter, type Tag } from './datum';

/** Was Eingabezeile und Formular als Fälligkeit anbieten, mit der Beschriftung. */
export const faelligkeiten = {
	heute: 'Heute',
	morgen: 'Morgen',
	ohne: 'Ohne Datum'
} as const;

export type Faelligkeit = keyof typeof faelligkeiten;

export const istFaelligkeit = (wahl: unknown): wahl is Faelligkeit =>
	typeof wahl === 'string' && Object.hasOwn(faelligkeiten, wahl);

export function faelligAm(wahl: Faelligkeit, heute: Tag): Tag | null {
	if (wahl === 'ohne') return null;
	return wahl === 'morgen' ? tageSpaeter(heute, 1) : heute;
}
