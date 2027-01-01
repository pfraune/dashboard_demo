import { expect, test } from 'vitest';
import { ordneAufgaben } from './aufgaben';

const aufgaben = [
	{ titel: 'übermorgen', faelligAm: '2027-01-03' },
	{ titel: 'ohne Datum', faelligAm: null },
	{ titel: 'morgen', faelligAm: '2027-01-02' },
	{ titel: 'heute', faelligAm: '2027-01-01' },
	{ titel: 'gestern', faelligAm: '2026-12-31' }
];

const titel = (liste: { titel: string }[]) => liste.map((aufgabe) => aufgabe.titel);

test('Aufgaben verteilen sich nach ihrem Datum', () => {
	const ordnung = ordneAufgaben(aufgaben, '2027-01-01');

	expect(titel(ordnung.zuErledigen)).toEqual(['gestern', 'heute']);
	expect(titel(ordnung.morgen)).toEqual(['morgen']);
	expect(titel(ordnung.mitDatum)).toEqual(['gestern', 'heute', 'morgen', 'übermorgen']);
	expect(titel(ordnung.ohneDatum)).toEqual(['ohne Datum']);
});

test('Am nächsten Tag steht die Aufgabe von morgen unter heute', () => {
	const ordnung = ordneAufgaben(aufgaben, '2027-01-02');

	expect(titel(ordnung.zuErledigen)).toEqual(['gestern', 'heute', 'morgen']);
	expect(titel(ordnung.morgen)).toEqual(['übermorgen']);
});
