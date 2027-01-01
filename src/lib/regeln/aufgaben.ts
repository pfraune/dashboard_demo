import { tageSpaeter, type Tag } from './datum';

interface Zustand {
	faelligAm: Tag | null;
	/** Tag des Abhakens, leer bei offenen Aufgaben */
	erledigtAm: Tag | null;
}

export const istUeberfaellig = ({ faelligAm, erledigtAm }: Zustand, heute: Tag): boolean =>
	erledigtAm === null && faelligAm !== null && faelligAm < heute;

/** Abgehaktes lässt sich bis Mitternacht wieder öffnen. */
export const laesstSichOeffnen = (erledigtAm: Tag, heute: Tag): boolean => erledigtAm === heute;

/** Verteilt Aufgaben auf die Abschnitte der Oberfläche, offene jeweils mit der ältesten Fälligkeit zuerst. */
export function ordneAufgaben<A extends Zustand>(aufgaben: A[], heute: Tag) {
	const offen = aufgaben.filter((aufgabe) => aufgabe.erledigtAm === null);
	const mitDatum = offen
		.filter((aufgabe): aufgabe is A & { faelligAm: Tag } => aufgabe.faelligAm !== null)
		.sort((a, b) => (a.faelligAm < b.faelligAm ? -1 : a.faelligAm > b.faelligAm ? 1 : 0));
	const morgen = tageSpaeter(heute, 1);

	return {
		zuErledigen: mitDatum.filter((aufgabe) => aufgabe.faelligAm <= heute),
		ueberfaellig: mitDatum.filter((aufgabe) => istUeberfaellig(aufgabe, heute)),
		morgen: mitDatum.filter((aufgabe) => aufgabe.faelligAm === morgen),
		mitDatum,
		ohneDatum: offen.filter((aufgabe) => aufgabe.faelligAm === null),
		erledigt: aufgaben.filter((aufgabe) => aufgabe.erledigtAm === heute)
	};
}
