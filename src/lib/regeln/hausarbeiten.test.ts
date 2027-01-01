import { describe, expect, test } from 'vitest';
import {
	aendereHausarbeit,
	faelligkeitstag,
	fehlerIn,
	hakeHausarbeitAb,
	naechsterFaelligkeitstag,
	oeffneHausarbeit,
	ordneHausarbeiten,
	startVorschlag,
	type Einheit,
	type Rhythmus
} from './hausarbeiten';

const rhythmus = (anzahl: number, einheit: Einheit, start: string): Rhythmus => ({
	start,
	anzahl,
	einheit
});

describe('Die festen Tage eines Rhythmus', () => {
	test.each([
		['jeden Tag über den Jahreswechsel', rhythmus(1, 'tage', '2026-12-30'), ['2026-12-30', '2026-12-31', '2027-01-01']],
		['alle 3 Tage über das Ende des Februars im Schaltjahr', rhythmus(3, 'tage', '2028-02-26'), ['2028-02-26', '2028-02-29', '2028-03-03']],
		['jeden Samstag', rhythmus(1, 'wochen', '2027-01-02'), ['2027-01-02', '2027-01-09', '2027-01-16']],
		['jeden Sonntag über die Umstellung auf Sommerzeit', rhythmus(1, 'wochen', '2027-03-21'), ['2027-03-21', '2027-03-28', '2027-04-04']],
		['alle 2 Wochen über die Umstellung auf Winterzeit', rhythmus(2, 'wochen', '2027-10-24'), ['2027-10-24', '2027-11-07', '2027-11-21']],
		['jeden Monat ab dem 31. Januar', rhythmus(1, 'monate', '2027-01-31'), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31']],
		['jeden Monat ab dem 31. Januar im Schaltjahr', rhythmus(1, 'monate', '2028-01-31'), ['2028-01-31', '2028-02-29', '2028-03-31']],
		['alle 3 Monate über den Jahreswechsel', rhythmus(3, 'monate', '2026-11-30'), ['2026-11-30', '2027-02-28', '2027-05-30']],
		['alle 12 Monate ab dem 29. Februar', rhythmus(12, 'monate', '2028-02-29'), ['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']]
	])('%s', (_, regel, tage) => {
		expect(tage.map((_, k) => faelligkeitstag(regel, k))).toEqual(tage);
	});
});

describe('Der nächste Fälligkeitstag', () => {
	const samstags = rhythmus(1, 'wochen', '2027-01-02');
	const amLetzten = rhythmus(1, 'monate', '2027-01-31');

	test.each([
		['noch nie erledigt: das Startdatum', samstags, null, '2027-01-02'],
		['am Dienstag danach erledigt: der folgende Samstag', samstags, '2027-01-05', '2027-01-09'],
		['am Montag nach zwei überfälligen Tagen erledigt: erst der nächste', samstags, '2027-01-11', '2027-01-16'],
		['am Fälligkeitstag selbst erledigt', samstags, '2027-01-09', '2027-01-16'],
		['erledigt vor dem Startdatum', samstags, '2026-12-20', '2027-01-02'],
		['Monatsende: nach dem 31. Januar', amLetzten, '2027-01-31', '2027-02-28'],
		['Monatsende: einen Tag vor dem kurzen Monatsende', amLetzten, '2027-02-27', '2027-02-28'],
		['Monatsende: nach dem 28. Februar', amLetzten, '2027-02-28', '2027-03-31'],
		['alle 3 Monate, mitten dazwischen', rhythmus(3, 'monate', '2026-11-30'), '2027-04-01', '2027-05-30'],
		['alle 3 Tage über die Umstellung auf Sommerzeit', rhythmus(3, 'tage', '2027-03-26'), '2027-03-28', '2027-03-29'],
		['alle 3 Tage über die Umstellung auf Winterzeit', rhythmus(3, 'tage', '2027-10-29'), '2027-11-01', '2027-11-04']
	])('%s', (_, regel, erledigtBis, tag) => {
		expect(naechsterFaelligkeitstag(regel, erledigtBis)).toBe(tag);
	});
});

describe('„Bad putzen“, jeden Samstag ab dem 2. Januar, abhaken und wieder öffnen', () => {
	const bad = {
		rhythmus: rhythmus(1, 'wochen', '2027-01-02'),
		erledigtBis: null,
		davorErledigtBis: null,
		faelligAm: '2027-01-02'
	};

	test.each([
		['am Fälligkeitstag', '2027-01-02', '2027-01-09'],
		['am 5. für den 2.', '2027-01-05', '2027-01-09'],
		['am 11. für den 2. und 9. zusammen', '2027-01-11', '2027-01-16']
	])('Erledigt %s', (_, heute, wieder) => {
		expect(hakeHausarbeitAb(bad, heute)?.faelligAm).toBe(wieder);
	});

	test('Vor dem Fälligkeitstag geht es nicht, auch nicht erneut nach dem Abhaken', () => {
		expect(hakeHausarbeitAb(bad, '2027-01-01')).toBeUndefined();
		const erledigt = hakeHausarbeitAb(bad, '2027-01-05')!;
		expect(hakeHausarbeitAb(erledigt, '2027-01-05')).toBeUndefined();
		expect(hakeHausarbeitAb(erledigt, '2027-01-07')).toBeUndefined();
		expect(hakeHausarbeitAb(erledigt, '2027-01-09')?.faelligAm).toBe('2027-01-16');
	});

	test('Wieder geöffnet gilt der alte Stand, aber nur am Tag des Abhakens', () => {
		const einmal = hakeHausarbeitAb(bad, '2027-01-05')!;
		const zweimal = hakeHausarbeitAb(einmal, '2027-01-20')!;

		expect(oeffneHausarbeit(einmal, '2027-01-05')).toMatchObject({
			erledigtBis: null,
			faelligAm: '2027-01-02'
		});
		expect(oeffneHausarbeit(zweimal, '2027-01-20')).toMatchObject({
			erledigtBis: '2027-01-05',
			faelligAm: '2027-01-09'
		});
		expect(oeffneHausarbeit(zweimal, '2027-01-21')).toBeUndefined();
		expect(oeffneHausarbeit(bad, '2027-01-02')).toBeUndefined();
	});

	test('Nach geändertem Rhythmus gibt es nichts mehr zu öffnen', () => {
		const erledigt = { titel: 'Bad putzen', notiz: null, ...hakeHausarbeitAb(bad, '2027-01-05')! };
		const geaendert = aendereHausarbeit(erledigt, {
			titel: 'Bad putzen',
			notiz: null,
			rhythmus: rhythmus(2, 'wochen', '2027-01-09')
		});
		expect(oeffneHausarbeit(geaendert, '2027-01-05')).toBeUndefined();
	});
});

test('Hausarbeiten verteilen sich nach ihrem Fälligkeitstag, heute Erledigtes steht für sich', () => {
	const ordnung = ordneHausarbeiten(
		[
			{ faelligAm: '2027-01-03', erledigtBis: null },
			{ faelligAm: '2027-01-01', erledigtBis: null },
			{ faelligAm: '2027-01-02', erledigtBis: '2026-12-26' },
			{ faelligAm: '2026-12-30', erledigtBis: null },
			{ faelligAm: '2027-01-02', erledigtBis: '2027-01-01' }
		],
		'2027-01-01'
	);
	const tage = (liste: { faelligAm: string }[]) => liste.map(({ faelligAm }) => faelligAm);

	expect(tage(ordnung.jetztDran)).toEqual(['2026-12-30', '2027-01-01']);
	expect(tage(ordnung.ueberfaellig)).toEqual(['2026-12-30']);
	expect(ordnung.erledigt).toEqual([{ faelligAm: '2027-01-02', erledigtBis: '2027-01-01' }]);
	expect(tage(ordnung.morgen)).toEqual(['2027-01-02']);
	expect(tage(ordnung.spaeter)).toEqual(['2027-01-02', '2027-01-03']);
});

describe('Eine Hausarbeit ändern', () => {
	const bad = {
		titel: 'Bad putzen',
		notiz: null,
		rhythmus: rhythmus(1, 'wochen', '2027-01-02'),
		erledigtBis: '2027-01-05',
		faelligAm: '2027-01-09'
	};

	test('Nur Titel oder Notiz zu ändern, setzt nichts zurück', () => {
		expect(
			aendereHausarbeit(bad, {
				titel: 'Badezimmer putzen',
				notiz: 'Auch den Spiegel',
				rhythmus: rhythmus(1, 'wochen', '2027-01-02')
			})
		).toEqual({
			titel: 'Badezimmer putzen',
			notiz: 'Auch den Spiegel',
			rhythmus: rhythmus(1, 'wochen', '2027-01-02'),
			erledigtBis: '2027-01-05',
			faelligAm: '2027-01-09'
		});
	});

	test.each([
		['anderes Startdatum', rhythmus(1, 'wochen', '2027-01-03'), '2027-01-03'],
		['andere Anzahl', rhythmus(2, 'wochen', '2027-01-02'), '2027-01-02'],
		['andere Einheit', rhythmus(1, 'monate', '2027-01-02'), '2027-01-02']
	])('Ein geänderter Rhythmus gilt ab dem Startdatum: %s', (_, neu, faelligAm) => {
		const geaendert = aendereHausarbeit(bad, { titel: bad.titel, notiz: null, rhythmus: neu });
		expect(geaendert.erledigtBis).toBeNull();
		expect(geaendert.faelligAm).toBe(faelligAm);
	});
});

describe('Das vorgeschlagene Startdatum bei geändertem Rhythmus', () => {
	const samstags = rhythmus(1, 'wochen', '2026-01-03');

	test.each([
		['der nächste Samstag statt eines Starts vor einem Jahr', samstags, null, '2027-01-01', '2027-01-02'],
		['heute, wenn heute ein fester Tag ist', samstags, null, '2027-01-02', '2027-01-02'],
		['der nächste feste Tag, wenn heute schon erledigt ist', samstags, '2027-01-02', '2027-01-02', '2027-01-09'],
		['ein Startdatum in der Zukunft bleibt', rhythmus(1, 'wochen', '2027-03-06'), null, '2027-01-01', '2027-03-06'],
		['am Monatsende der letzte Tag', rhythmus(1, 'monate', '2026-08-31'), null, '2027-02-10', '2027-02-28']
	])('%s', (_, alt, erledigtBis, heute, tag) => {
		expect(startVorschlag({ rhythmus: alt, erledigtBis }, { anzahl: 2, einheit: 'wochen' }, heute)).toBe(tag);
	});

	test('ohne Änderung an Anzahl und Einheit bleibt das Startdatum', () => {
		const hausarbeit = { rhythmus: samstags, erledigtBis: null };
		expect(startVorschlag(hausarbeit, { anzahl: 1, einheit: 'wochen' }, '2027-01-01')).toBe('2026-01-03');
	});
});

describe('Pflichtangaben', () => {
	const angaben = (titel: string, regel: Rhythmus) => ({ titel, notiz: null, rhythmus: regel });

	test('Titel und Rhythmus genügen', () => {
		expect(fehlerIn(angaben('Bad putzen', rhythmus(1, 'wochen', '2027-01-02')))).toBeUndefined();
	});

	test.each([
		['Titel fehlt', '', rhythmus(1, 'wochen', '2027-01-02'), 'titel'],
		['Anzahl fehlt', 'Bad', rhythmus(NaN, 'wochen', '2027-01-02'), 'anzahl'],
		['Anzahl ist 0', 'Bad', rhythmus(0, 'wochen', '2027-01-02'), 'anzahl'],
		['Anzahl ist gebrochen', 'Bad', rhythmus(1.5, 'wochen', '2027-01-02'), 'anzahl'],
		['Anzahl ist zu groß', 'Bad', rhythmus(1000, 'wochen', '2027-01-02'), 'anzahl'],
		['Startdatum fehlt', 'Bad', rhythmus(1, 'wochen', ''), 'start'],
		['Startdatum gibt es nicht', 'Bad', rhythmus(1, 'wochen', '2027-02-30'), 'start']
	])('%s', (_, titel, regel, feld) => {
		expect(fehlerIn(angaben(titel, regel))?.feld).toBe(feld);
	});
});
