import type { Aufgabe } from './aufgaben';
import type { Hausarbeit } from './hausarbeiten';

/** Was in den Listen steht und sich im Formular ändern lässt */
export type Eintrag = Aufgabe | Hausarbeit;

export const TITEL_FEHLT = 'Bitte einen Titel eingeben';
