import { tageSpaeter, type Tag } from './datum';
import { istUeberfaellig, nachFaelligkeit } from './faelligkeit';

export interface Aufgabe {
	art: 'aufgabe';
	id: number;
	titel: string;
	faelligAm: Tag | null;
	notiz: string | null;
	/** Tag des Abhakens, leer bei offenen Aufgaben */
	erledigtAm: Tag | null;
}

/** Was sich im Formular eingeben lässt */
export type Angaben = Pick<Aufgabe, 'titel' | 'faelligAm' | 'notiz'>;

/** Was die Regeln von einer Aufgabe wissen müssen */
type Zeitangaben = Pick<Aufgabe, 'faelligAm' | 'erledigtAm'>;

/** Abgehaktes ist bis Mitternacht zu sehen und lässt sich so lange wieder öffnen. */
export const laesstSichOeffnen = (erledigtAm: Tag | null, heute: Tag): boolean =>
	erledigtAm === heute;

/** Verteilt Aufgaben auf die Abschnitte der Oberfläche, offene jeweils mit der ältesten Fälligkeit zuerst. */
export function ordneAufgaben<A extends Zeitangaben>(aufgaben: A[], heute: Tag) {
	const offen = aufgaben.filter((aufgabe) => aufgabe.erledigtAm === null);
	const mitDatum = nachFaelligkeit(
		offen.filter((aufgabe): aufgabe is A & { faelligAm: Tag } => aufgabe.faelligAm !== null)
	);
	const morgen = tageSpaeter(heute, 1);

	return {
		zuErledigen: mitDatum.filter((aufgabe) => aufgabe.faelligAm <= heute),
		ueberfaellig: mitDatum.filter((aufgabe) => istUeberfaellig(aufgabe.faelligAm, heute)),
		morgen: mitDatum.filter((aufgabe) => aufgabe.faelligAm === morgen),
		mitDatum,
		ohneDatum: offen.filter((aufgabe) => aufgabe.faelligAm === null),
		erledigt: aufgaben.filter((aufgabe) => laesstSichOeffnen(aufgabe.erledigtAm, heute))
	};
}
