import { istTag, monateSpaeter, monateZwischen, tageSpaeter, tageZwischen, type Tag } from './datum';
import { istUeberfaellig, nachFaelligkeit } from './faelligkeit';
import { TITEL_FEHLT } from './eintrag';

/** Die wählbaren Einheiten eines Rhythmus, mit der Beschriftung. */
export const einheiten = {
	tage: 'Tage',
	wochen: 'Wochen',
	monate: 'Monate'
} as const;

export type Einheit = keyof typeof einheiten;

export const istEinheit = (wahl: string): wahl is Einheit => Object.hasOwn(einheiten, wahl);

/** Alle `anzahl` Einheiten ab dem Startdatum */
export interface Rhythmus {
	start: Tag;
	anzahl: number;
	einheit: Einheit;
}

const HOECHSTE_ANZAHL = 999;
const TAGE_JE_EINHEIT = { tage: 1, wochen: 7 };

export interface Hausarbeit {
	art: 'hausarbeit';
	id: number;
	titel: string;
	notiz: string | null;
	rhythmus: Rhythmus;
	/** Alle Fälligkeitstage bis einschließlich diesem sind erledigt, leer ohne Erledigung */
	erledigtBis: Tag | null;
	/** `erledigtBis` vor dem letzten Abhaken, damit Wiederöffnen den alten Stand herstellt */
	davorErledigtBis: Tag | null;
	/** Ergibt sich aus Rhythmus und `erledigtBis` */
	faelligAm: Tag;
}

/** Was sich im Formular eingeben lässt */
export type Hausarbeitsangaben = Pick<Hausarbeit, 'titel' | 'notiz' | 'rhythmus'>;

/** Prüft die Pflichtangaben und nennt das erste Feld, das nicht stimmt. */
export function fehlerIn({
	titel,
	rhythmus: { start, anzahl }
}: Hausarbeitsangaben): { feld: 'titel' | 'anzahl' | 'start'; meldung: string } | undefined {
	if (!titel) return { feld: 'titel', meldung: TITEL_FEHLT };
	if (!Number.isInteger(anzahl) || anzahl < 1 || anzahl > HOECHSTE_ANZAHL) {
		return { feld: 'anzahl', meldung: `Bitte eine ganze Zahl von 1 bis ${HOECHSTE_ANZAHL} eingeben` };
	}
	if (!istTag(start)) return { feld: 'start', meldung: 'Bitte ein Startdatum wählen' };
}

/**
 * Der feste Tag Nummer `k`, beginnend mit 0 am Startdatum. Monate zählen immer vom Startdatum aus, damit auf den
 * 28. Februar wieder der 31. März folgt.
 */
export function faelligkeitstag({ start, anzahl, einheit }: Rhythmus, k: number): Tag {
	if (einheit === 'monate') return monateSpaeter(start, k * anzahl);
	return tageSpaeter(start, k * anzahl * TAGE_JE_EINHEIT[einheit]);
}

/** Der erste feste Tag, der noch nicht erledigt ist. */
export function naechsterFaelligkeitstag(rhythmus: Rhythmus, erledigtBis: Tag | null): Tag {
	const { start, anzahl, einheit } = rhythmus;
	if (erledigtBis === null || erledigtBis < start) return start;
	const vergangen =
		einheit === 'monate'
			? monateZwischen(start, erledigtBis)
			: tageZwischen(start, erledigtBis) / TAGE_JE_EINHEIT[einheit];
	// Dieser Tag liegt höchstens im selben Monat noch nach `erledigtBis`, alle davor sind erledigt.
	const k = Math.floor(vergangen / anzahl);
	const tag = faelligkeitstag(rhythmus, k);
	return tag > erledigtBis ? tag : faelligkeitstag(rhythmus, k + 1);
}

const istGleich = (a: Rhythmus, b: Rhythmus) =>
	a.start === b.start && a.anzahl === b.anzahl && a.einheit === b.einheit;

/** Ein geänderter Rhythmus gilt ab seinem Startdatum, alles Erledigte und Überfällige davor zählt nicht mehr. */
export function aendereHausarbeit<
	H extends Hausarbeitsangaben & Pick<Hausarbeit, 'erledigtBis' | 'faelligAm'>
>(hausarbeit: H, angaben: Hausarbeitsangaben): H {
	const erledigtBis = istGleich(hausarbeit.rhythmus, angaben.rhythmus)
		? hausarbeit.erledigtBis
		: null;
	return {
		...hausarbeit,
		...angaben,
		erledigtBis,
		faelligAm: naechsterFaelligkeitstag(angaben.rhythmus, erledigtBis)
	};
}

/**
 * Das Startdatum, das zu einer neuen Anzahl oder Einheit passt: der nächste offene feste Tag ab heute. So bleibt etwa
 * der Samstag erhalten, aber kein alter Rückstand. Ohne Änderung bleibt das bisherige Startdatum.
 */
export function startVorschlag(
	{ rhythmus, erledigtBis }: Pick<Hausarbeit, 'rhythmus' | 'erledigtBis'>,
	neu: Pick<Rhythmus, 'anzahl' | 'einheit'>,
	heute: Tag
): Tag {
	if (istGleich(rhythmus, { ...rhythmus, ...neu })) return rhythmus.start;
	const gestern = tageSpaeter(heute, -1);
	return naechsterFaelligkeitstag(
		rhythmus,
		erledigtBis !== null && erledigtBis > gestern ? erledigtBis : gestern
	);
}

/** Was die Regeln zum Abhaken von einer Hausarbeit wissen müssen */
type Stand = Pick<Hausarbeit, 'rhythmus' | 'erledigtBis' | 'davorErledigtBis' | 'faelligAm'>;

/** Heute Abgehaktes ist bis Mitternacht zu sehen und lässt sich so lange wieder öffnen. */
export const istHeuteErledigt = (
	{ erledigtBis }: Pick<Hausarbeit, 'erledigtBis'>,
	heute: Tag
): boolean => erledigtBis === heute;

/** Erledigt alles, was bis heute fällig war. Liefert nichts, wenn die Hausarbeit noch nicht wieder fällig ist. */
export function hakeHausarbeitAb<H extends Stand>(hausarbeit: H, heute: Tag): H | undefined {
	if (hausarbeit.faelligAm > heute) return;
	return {
		...hausarbeit,
		erledigtBis: heute,
		davorErledigtBis: hausarbeit.erledigtBis,
		faelligAm: naechsterFaelligkeitstag(hausarbeit.rhythmus, heute)
	};
}

/** Stellt den Stand vor dem Abhaken her. Liefert nichts, wenn die Hausarbeit nicht heute abgehakt wurde. */
export function oeffneHausarbeit<H extends Stand>(hausarbeit: H, heute: Tag): H | undefined {
	if (!istHeuteErledigt(hausarbeit, heute)) return;
	const erledigtBis = hausarbeit.davorErledigtBis;
	return {
		...hausarbeit,
		erledigtBis,
		davorErledigtBis: null,
		faelligAm: naechsterFaelligkeitstag(hausarbeit.rhythmus, erledigtBis)
	};
}

/** Verteilt Hausarbeiten auf die Abschnitte der Oberfläche, jeweils mit der ältesten Fälligkeit zuerst. */
export function ordneHausarbeiten<H extends Pick<Hausarbeit, 'faelligAm' | 'erledigtBis'>>(
	hausarbeiten: H[],
	heute: Tag
) {
	const alle = nachFaelligkeit(hausarbeiten);
	const sortiert = alle.filter((hausarbeit) => !istHeuteErledigt(hausarbeit, heute));
	const morgen = tageSpaeter(heute, 1);
	return {
		jetztDran: sortiert.filter(({ faelligAm }) => faelligAm <= heute),
		ueberfaellig: sortiert.filter(({ faelligAm }) => istUeberfaellig(faelligAm, heute)),
		erledigt: alle.filter((hausarbeit) => istHeuteErledigt(hausarbeit, heute)),
		morgen: sortiert.filter(({ faelligAm }) => faelligAm === morgen),
		spaeter: sortiert.filter(({ faelligAm }) => faelligAm > heute)
	};
}
