import type { Tag } from './datum';
import type { Eintrag } from './eintrag';
import { hakeHausarbeitAb, istHeuteErledigt, oeffneHausarbeit } from './hausarbeiten';

/** Ob das Kästchen eines angezeigten Eintrags abgehakt ist */
export const istErledigt = (eintrag: Eintrag, heute: Tag): boolean =>
	eintrag.art === 'aufgabe' ? eintrag.erledigtAm !== null : istHeuteErledigt(eintrag, heute);

/** Der Eintrag, nachdem sein Kästchen angetippt wurde. Steht es schon so, bleibt er unverändert. */
export function mitHaken(eintrag: Eintrag, erledigt: boolean, heute: Tag): Eintrag {
	if (eintrag.art === 'aufgabe') return { ...eintrag, erledigtAm: erledigt ? heute : null };
	return (erledigt ? hakeHausarbeitAb : oeffneHausarbeit)(eintrag, heute) ?? eintrag;
}
