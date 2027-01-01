import { tageSpaeter, type Tag } from './datum';

interface MitFaelligkeit {
	faelligAm: Tag | null;
}

/** Verteilt offene Aufgaben auf die Abschnitte der Oberfläche, jeweils die älteste Fälligkeit zuerst. */
export function ordneAufgaben<A extends MitFaelligkeit>(aufgaben: A[], heute: Tag) {
	const mitDatum = aufgaben
		.filter((aufgabe): aufgabe is A & { faelligAm: Tag } => aufgabe.faelligAm !== null)
		.sort((a, b) => (a.faelligAm < b.faelligAm ? -1 : a.faelligAm > b.faelligAm ? 1 : 0));
	const morgen = tageSpaeter(heute, 1);

	return {
		zuErledigen: mitDatum.filter((aufgabe) => aufgabe.faelligAm <= heute),
		morgen: mitDatum.filter((aufgabe) => aufgabe.faelligAm === morgen),
		mitDatum,
		ohneDatum: aufgaben.filter((aufgabe) => aufgabe.faelligAm === null)
	};
}
