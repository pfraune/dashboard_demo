import { describe, expect, test } from 'vitest';
import { istTag, tagInBerlin, tageSpaeter, tageZwischen } from './datum';

describe('Der heutige Tag richtet sich nach deutscher Zeit', () => {
	test.each([
		['im Winter kurz vor Mitternacht', '2027-01-01T22:59:59Z', '2027-01-01'],
		['im Winter ab Mitternacht', '2027-01-01T23:00:00Z', '2027-01-02'],
		['im Sommer kurz vor Mitternacht', '2027-07-01T21:59:59Z', '2027-07-01'],
		['im Sommer ab Mitternacht', '2027-07-01T22:00:00Z', '2027-07-02'],
		['zum Jahreswechsel', '2026-12-31T23:30:00Z', '2027-01-01']
	])('%s', (_, zeitpunkt, tag) => {
		expect(tagInBerlin(new Date(zeitpunkt))).toBe(tag);
	});
});

describe('Der folgende Tag', () => {
	test.each([
		['zum Monatswechsel', '2027-01-31', '2027-02-01'],
		['zum Jahreswechsel', '2026-12-31', '2027-01-01'],
		['Ende Februar', '2027-02-28', '2027-03-01'],
		['Ende Februar im Schaltjahr', '2028-02-28', '2028-02-29'],
		['vor der Umstellung auf Sommerzeit', '2027-03-27', '2027-03-28'],
		['am Tag der Umstellung auf Sommerzeit', '2027-03-28', '2027-03-29'],
		['am Tag der Umstellung auf Winterzeit', '2027-10-31', '2027-11-01']
	])('%s', (_, tag, folgetag) => {
		expect(tageSpaeter(tag, 1)).toBe(folgetag);
	});
});

describe('Der Abstand zwischen zwei Tagen', () => {
	test.each([
		['am selben Tag', '2027-01-01', '2027-01-01', 0],
		['über den Jahreswechsel', '2026-12-30', '2027-01-02', 3],
		['über die Umstellung auf Sommerzeit', '2027-03-27', '2027-03-29', 2],
		['über die Umstellung auf Winterzeit', '2027-10-30', '2027-11-01', 2]
	])('%s', (_, von, bis, tage) => {
		expect(tageZwischen(von, bis)).toBe(tage);
	});
});

describe('Ein eingegebenes Datum', () => {
	test.each([
		['ein gewöhnlicher Tag', '2027-01-08', true],
		['der 29. Februar im Schaltjahr', '2028-02-29', true],
		['der 29. Februar in anderen Jahren', '2027-02-29', false],
		['der 31. April', '2027-04-31', false],
		['ein 13. Monat', '2027-13-01', false],
		['deutsche Schreibweise', '08.01.2027', false],
		['ein Datum mit Uhrzeit', '2027-01-08T10:00:00Z', false],
		['leerer Text', '', false]
	])('%s', (_, text, gueltig) => {
		expect(istTag(text)).toBe(gueltig);
	});
});
