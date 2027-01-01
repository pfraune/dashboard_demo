import { createContext } from 'svelte';
import type { Eintrag } from '#lib/regeln/eintrag.ts';

/** Was das Formular zeigt: einen Eintrag zum Ändern oder eine leere Hausarbeit */
export type Formularinhalt = Eintrag | 'neueHausarbeit';

/** Öffnet das Formular. Es liegt im Rahmen, damit es jedes Neuladen der Listen übersteht. */
export const [formularOeffner, setzeFormularOeffner] =
	createContext<(inhalt: Formularinhalt) => void>();
