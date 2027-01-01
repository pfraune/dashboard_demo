import { expect, test } from './anwendung';
import { abschnitt, legeAn, legeHausarbeitAn, oeffneFormular, reiter } from './bedienung';

// Der 1. Januar 2027 ist ein Freitag.

test('Eine neue Hausarbeit steht mit Rhythmus und Fälligkeitstag in der Haushaltsliste', async ({
	page
}) => {
	await page.goto('/haushalt');
	await page.getByRole('button', { name: 'Neue Hausarbeit' }).click();
	const formular = page.getByRole('dialog', { name: 'Neue Hausarbeit' });
	await expect(formular.getByLabel('Titel')).toBeFocused();
	await expect(formular.getByRole('button', { name: 'Löschen' })).toHaveCount(0);
	await formular.getByLabel('Titel').fill('Bad putzen');
	await formular.getByLabel('Notiz').fill('Auch den Spiegel');
	await formular.getByLabel('Startdatum').fill('2027-01-02');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('status')).toHaveText('Hausarbeit angelegt');
	await expect(abschnitt(page, 'Jetzt dran')).toContainText('Nichts fällig.');

	// Voreingestellt ist ein Rhythmus von einer Woche ab heute.
	await legeHausarbeitAn(page, { titel: 'Staubsaugen' });
	await page.reload();
	await expect(abschnitt(page, 'Jetzt dran').getByRole('listitem')).toHaveText([
		/^\s*Staubsaugen\s*fällig heute · jeden Freitag\s*$/
	]);
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/^\s*Bad putzen\s*fällig morgen · jeden Samstag\s*Auch den Spiegel\s*$/
	]);
});

test('Die Liste nennt jeden Rhythmus verständlich und sortiert nach Fälligkeit', async ({ page }) => {
	await page.goto('/haushalt');
	for (const hausarbeit of [
		{ titel: 'Fenster putzen', anzahl: 3, einheit: 'Monate', start: '2027-03-31' },
		{ titel: 'Blumen gießen', anzahl: 3, einheit: 'Tage', start: '2027-01-04' },
		{ titel: 'Spülmaschine ausräumen', anzahl: 1, einheit: 'Tage', start: '2027-01-03' },
		{ titel: 'Filter wechseln', anzahl: 1, einheit: 'Monate', start: '2027-01-31' },
		{ titel: 'Bettwäsche wechseln', anzahl: 2, einheit: 'Wochen', start: '2027-01-09' },
		{ titel: 'Heizung warten', anzahl: 12, einheit: 'Monate', start: '2028-01-07' }
	] as const) {
		await legeHausarbeitAn(page, hausarbeit);
	}

	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/Spülmaschine ausräumen\s*fällig So\., 3\. Jan\. · jeden Tag/,
		/Blumen gießen\s*fällig Mo\., 4\. Jan\. · alle 3 Tage/,
		/Bettwäsche wechseln\s*fällig Sa\., 9\. Jan\. · alle 2 Wochen/,
		/Filter wechseln\s*fällig So\., 31\. Jan\. · jeden Monat/,
		/Fenster putzen\s*fällig Mi\., 31\. März · alle 3 Monate/,
		// Ohne Jahr sähe es nach nächster Woche aus.
		/Heizung warten\s*fällig Fr\., 7\. Jan\. 2028 · alle 12 Monate/
	]);
});

test('Fällige Hausarbeiten stehen in „Heute“ mit Überfälligem zuerst, die von morgen unter „Morgen“', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Paket zur Post bringen', 'Morgen');
	await reiter(page, 'Haushalt').click();
	await legeHausarbeitAn(page, { titel: 'Müll rausstellen', start: '2026-12-31' });
	await legeHausarbeitAn(page, { titel: 'Bad putzen', start: '2027-01-02' });
	await legeHausarbeitAn(page, { titel: 'Fenster putzen', start: '2027-01-03' });
	await reiter(page, 'Heute').click();

	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveText([
		/Müll rausstellen\s*!\s*überfällig seit gestern\s*Haushalt/,
		/Zahnarzt anrufen/
	]);
	await expect(abschnitt(page, 'Morgen').getByRole('listitem')).toHaveText([
		/Paket zur Post bringen/,
		/Bad putzen\s*Haushalt/
	]);
	await expect(page.getByText('Fenster putzen')).toHaveCount(0);

	await anwendung.stelleUhr('2027-01-02T00:00:00+01:00');
	await page.reload();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveText([
		/Müll rausstellen\s*!\s*überfällig seit 2 Tagen/,
		/Zahnarzt anrufen/,
		/Paket zur Post bringen/,
		/Bad putzen/
	]);
	await expect(abschnitt(page, 'Morgen').getByRole('listitem')).toHaveText([/Fenster putzen/]);
	await reiter(page, 'Haushalt').click();
	await expect(abschnitt(page, 'Jetzt dran').getByRole('listitem')).toHaveText([
		/Müll rausstellen\s*!\s*überfällig seit 2 Tagen · jeden Donnerstag/,
		/Bad putzen\s*fällig heute · jeden Samstag/
	]);
});

test('Noch nicht fällige Hausarbeiten haben kein Kästchen, lassen sich aber ändern', async ({ page }) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, { titel: 'Bad putzn', start: '2027-01-09' });
	await expect(page.getByRole('checkbox')).toHaveCount(0);

	const formular = await oeffneFormular(page, 'Bad putzn', 'Hausarbeit');
	await expect(formular.getByLabel('Rhythmus')).toHaveValue('1');
	await expect(formular.getByLabel('Einheit')).toHaveValue('wochen');
	await expect(formular.getByLabel('Startdatum')).toHaveValue('2027-01-09');
	await formular.getByLabel('Titel').fill('Bad putzen');
	await formular.getByLabel('Notiz').fill('Auch den Spiegel');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('status')).toHaveText('Gespeichert');
	await page.reload();
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/Bad putzen\s*fällig Sa\., 9\. Jan\. · jeden Samstag\s*Auch den Spiegel/
	]);
});

test('Ein geänderter Rhythmus gilt ab dem neuen Startdatum, auch aus „Heute“ heraus', async ({
	page
}) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, { titel: 'Bad putzen', start: '2026-12-26' });
	await reiter(page, 'Heute').click();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toContainText(
		'überfällig seit 6 Tagen'
	);

	const formular = await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
	await formular.getByLabel('Rhythmus').fill('2');
	await formular.getByLabel('Einheit').selectOption('Monate');
	await formular.getByLabel('Startdatum').fill('2027-01-31');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('listitem')).toHaveCount(0);
	await reiter(page, 'Haushalt').click();
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/Bad putzen\s*fällig So\., 31\. Jan\. · alle 2 Monate/
	]);
});

test('Wer nur Anzahl oder Einheit ändert, beginnt am nächsten festen Tag und ohne Rückstand', async ({
	page
}) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, { titel: 'Bad putzen', start: '2026-01-03' });
	const formular = await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
	const start = formular.getByLabel('Startdatum');
	await expect(start).toHaveValue('2026-01-03');

	await formular.getByLabel('Rhythmus').fill('2');
	await expect(start).toHaveValue('2027-01-02');
	// Zurückgestellt gilt wieder das alte Startdatum, sonst wäre der Rhythmus doch geändert.
	await formular.getByLabel('Rhythmus').fill('1');
	await expect(start).toHaveValue('2026-01-03');
	await formular.getByLabel('Einheit').selectOption('Monate');
	await expect(start).toHaveValue('2027-01-02');

	// Ein selbst gewähltes Startdatum bleibt stehen.
	await start.fill('2027-01-16');
	await formular.getByLabel('Einheit').selectOption('Wochen');
	await formular.getByLabel('Rhythmus').fill('3');
	await expect(start).toHaveValue('2027-01-16');
	await formular.getByRole('button', { name: 'Abbrechen' }).click();

	await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
	await formular.getByLabel('Rhythmus').fill('2');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/Bad putzen\s*fällig morgen · alle 2 Wochen/
	]);
});

test('Ohne Titel, Anzahl oder Startdatum wird nicht gespeichert', async ({ page, anwendung }) => {
	await page.goto('/haushalt');
	await page.getByRole('button', { name: 'Neue Hausarbeit' }).click();
	const formular = page.getByRole('dialog', { name: 'Neue Hausarbeit' });
	for (const [feld, falsch, meldung, richtig] of [
		['Titel', '  ', 'Bitte einen Titel eingeben', 'Bad putzen'],
		['Rhythmus', '', 'Bitte eine ganze Zahl von 1 bis 999 eingeben', '1'],
		['Rhythmus', '0', 'Bitte eine ganze Zahl von 1 bis 999 eingeben', '1'],
		['Startdatum', '', 'Bitte ein Startdatum wählen', '2027-01-02']
	]) {
		await formular.getByLabel(feld).fill(falsch);
		await formular.getByRole('button', { name: 'Speichern' }).click();
		await expect(formular.getByRole('alert')).toHaveText(meldung);
		await expect(formular.getByLabel(feld)).toBeFocused();
		await formular.getByLabel(feld).fill(richtig);
	}

	// Auch die Anwendung selbst lehnt ab.
	const gueltig = { titel: 'Bad', anzahl: '1', einheit: 'wochen', start: '2027-01-02', notiz: '' };
	for (const falsch of [
		{ titel: ' ' },
		{ anzahl: '' },
		{ anzahl: '1.5' },
		{ einheit: 'jahre' },
		{ start: '2027-02-30' }
	]) {
		await page.request.post('/haushalt?/anlegen', {
			headers: { origin: anwendung.adresse },
			form: { ...gueltig, ...falsch }
		});
	}
	await page.reload();
	await expect(page.getByRole('listitem')).toHaveCount(0);
});

test('Eine Hausarbeit zu löschen verlangt eine Rückfrage und trifft keine Aufgabe', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await reiter(page, 'Haushalt').click();
	await legeHausarbeitAn(page, { titel: 'Bad putzen' });
	await reiter(page, 'Heute').click();

	// Beide haben die Kennung 1. Auch ohne neuen Stand darf nur die Hausarbeit verschwinden.
	await expect(page.getByRole('listitem')).toHaveCount(2);
	await page.route('**/*', (route) =>
		route.request().url().includes('loeschen') ? route.continue() : route.abort()
	);
	const formular = await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
	await formular.getByRole('button', { name: 'Löschen' }).click();
	await expect(page.getByRole('listitem', { includeHidden: true })).toHaveCount(2);
	await formular.getByRole('button', { name: 'Wirklich löschen?' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('listitem')).toHaveText([/Zahnarzt anrufen/]);

	await page.unroute('**/*');
	await page.reload();
	await expect(page.getByRole('listitem')).toHaveText([/Zahnarzt anrufen/]);
	await reiter(page, 'Haushalt').click();
	await expect(page.getByText('Noch keine Hausarbeiten')).toBeVisible();
});

test('Scheitert das Anlegen, bleibt das Formular mit allen Eingaben offen', async ({ page }) => {
	await page.goto('/haushalt');
	await page.getByRole('button', { name: 'Neue Hausarbeit' }).click();
	const formular = page.getByRole('dialog', { name: 'Neue Hausarbeit' });
	await formular.getByLabel('Titel').fill('Fenster putzen');
	await formular.getByLabel('Rhythmus').fill('3');
	await formular.getByLabel('Einheit').selectOption('Monate');
	await page.route('**/*', (route) => route.abort());
	await formular.getByRole('button', { name: 'Speichern' }).click();

	await expect(formular.getByRole('alert')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(formular.getByLabel('Titel')).toHaveValue('Fenster putzen');
	await expect(formular.getByLabel('Rhythmus')).toHaveValue('3');
	await expect(formular.getByLabel('Einheit')).toHaveValue('monate');
	await page.unroute('**/*');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('listitem')).toHaveText([/Fenster putzen\s*fällig heute · alle 3 Monate/]);
});
