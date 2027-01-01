import { describe, expect, test } from 'vitest';
import { laesstSichOeffnen, ordneAufgaben } from './aufgaben';

const offen = { erledigtAm: null };
const aufgaben = [
	{ titel: 'übermorgen', faelligAm: '2027-01-03', ...offen },
	{ titel: 'ohne Datum', faelligAm: null, ...offen },
	{ titel: 'morgen', faelligAm: '2027-01-02', ...offen },
	{ titel: 'heute', faelligAm: '2027-01-01', ...offen },
	{ titel: 'gestern', faelligAm: '2026-12-31', ...offen }
];

const titel = (liste: { titel: string }[]) => liste.map((aufgabe) => aufgabe.titel);

test('Aufgaben verteilen sich nach ihrem Datum', () => {
	const ordnung = ordneAufgaben(aufgaben, '2027-01-01');

	expect(titel(ordnung.zuErledigen)).toEqual(['gestern', 'heute']);
	expect(titel(ordnung.ueberfaellig)).toEqual(['gestern']);
	expect(titel(ordnung.morgen)).toEqual(['morgen']);
	expect(titel(ordnung.mitDatum)).toEqual(['gestern', 'heute', 'morgen', 'übermorgen']);
	expect(titel(ordnung.ohneDatum)).toEqual(['ohne Datum']);
});

test('Am nächsten Tag steht die Aufgabe von morgen unter heute', () => {
	const ordnung = ordneAufgaben(aufgaben, '2027-01-02');

	expect(titel(ordnung.zuErledigen)).toEqual(['gestern', 'heute', 'morgen']);
	expect(titel(ordnung.ueberfaellig)).toEqual(['gestern', 'heute']);
	expect(titel(ordnung.morgen)).toEqual(['übermorgen']);
});

describe('Erledigte Aufgaben', () => {
	const erledigt = aufgaben.map((aufgabe) => ({ ...aufgabe, erledigtAm: '2027-01-01' }));

	test('stehen am Tag des Abhakens nur unter „Erledigt“, egal wann sie fällig sind', () => {
		const ordnung = ordneAufgaben(erledigt, '2027-01-01');

		expect(titel(ordnung.erledigt)).toHaveLength(5);
		expect(ordnung.zuErledigen).toEqual([]);
		expect(ordnung.ueberfaellig).toEqual([]);
		expect(ordnung.morgen).toEqual([]);
		expect(ordnung.mitDatum).toEqual([]);
		expect(ordnung.ohneDatum).toEqual([]);
	});

	test('sind am nächsten Tag ausgeblendet', () => {
		const ordnung = ordneAufgaben(erledigt, '2027-01-02');

		expect(Object.values(ordnung).flat()).toEqual([]);
	});

	test('lassen sich nur am Tag des Abhakens wieder öffnen', () => {
		expect(laesstSichOeffnen('2027-01-01', '2027-01-01')).toBe(true);
		expect(laesstSichOeffnen('2027-01-01', '2027-01-02')).toBe(false);
	});
});
