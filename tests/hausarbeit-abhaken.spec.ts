import { expect, nachgeladen, test } from './anwendung';
import { abschnitt, kaestchen, legeAn, legeHausarbeitAn, oeffneFormular, reiter } from './bedienung';

// „Bad putzen“ steht jeden Samstag an: am 2., 9. und 16. Januar 2027.
const bad = { titel: 'Bad putzen', start: '2027-01-02' };

test('In „Heute“ abgehakt steht die Hausarbeit unter „Erledigt“ und am nächsten festen Tag wieder an', async ({
	page,
	anwendung
}) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, bad);
	await anwendung.stelleUhr('2027-01-05T12:00:00+01:00');
	await page.goto('/');
	await kaestchen(page, 'Bad putzen').click();

	await expect(page.getByRole('status')).toContainText('Erledigt, wieder Sa., 9. Jan.');
	const erledigt = abschnitt(page, 'Erledigt').getByRole('listitem');
	await expect(erledigt).toHaveText([/^\s*Bad putzen\s*wieder Sa\., 9\. Jan\.\s*Haushalt\s*$/]);
	await page.reload();
	await expect(erledigt).toHaveText([/Bad putzen\s*wieder Sa\., 9\. Jan\./]);
	await expect(kaestchen(page, 'Bad putzen')).toBeChecked();
	await expect(abschnitt(page, 'Zu erledigen')).toContainText('Nichts zu erledigen.');

	// Am 7. lässt sie sich nicht noch einmal abhaken.
	await anwendung.stelleUhr('2027-01-07T12:00:00+01:00');
	await page.reload();
	await expect(page.getByText('Bad putzen')).toHaveCount(0);
	await reiter(page, 'Haushalt').click();
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/Bad putzen\s*fällig Sa\., 9\. Jan\. · jeden Samstag/
	]);
	await expect(page.getByRole('checkbox')).toHaveCount(0);

	await anwendung.stelleUhr('2027-01-09T12:00:00+01:00');
	await reiter(page, 'Heute').click();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveText([/Bad putzen/]);
	await expect(kaestchen(page, 'Bad putzen')).not.toBeChecked();
});

test('Mehrfach überfällig steht sie nur einmal da und ist mit einem Abhaken im Haushalt erledigt', async ({
	page,
	anwendung
}) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, bad);
	await legeHausarbeitAn(page, { titel: 'Müll rausstellen', start: '2027-01-10' });
	await expect(reiter(page, 'Haushalt')).toHaveAccessibleName('Haushalt');
	await anwendung.stelleUhr('2027-01-11T12:00:00+01:00');
	await page.reload();
	await expect(reiter(page, 'Haushalt')).toHaveAccessibleName('Haushalt 2 überfällig');
	await expect(reiter(page, 'Aufgaben')).toHaveAccessibleName('Aufgaben');
	const jetztDran = abschnitt(page, 'Jetzt dran').getByRole('listitem');
	await expect(jetztDran).toHaveText([
		/Bad putzen\s*!\s*überfällig seit 9 Tagen/,
		/Müll rausstellen\s*!\s*überfällig seit gestern/
	]);

	await kaestchen(page, 'Bad putzen').click();
	await expect(reiter(page, 'Haushalt')).toHaveAccessibleName('Haushalt 1 überfällig');
	await expect(jetztDran).toHaveText([
		/Müll rausstellen/,
		/Bad putzen\s*wieder Sa\., 16\. Jan\. · jeden Samstag/
	]);
	await expect(page.getByRole('status')).toContainText('Erledigt, wieder Sa., 16. Jan.');
});

test('Bis Mitternacht wieder geöffnet, hat sie den alten Stand samt überfälligem Datum', async ({
	page,
	anwendung
}) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, bad);
	await anwendung.stelleUhr('2027-01-05T00:00:00+01:00');
	await page.goto('/');
	const offen = abschnitt(page, 'Zu erledigen').getByRole('listitem');

	await kaestchen(page, 'Bad putzen').click();
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByRole('status')).toHaveText('Wieder offen');
	await expect(offen).toHaveText([/Bad putzen\s*!\s*überfällig seit 3 Tagen/]);

	await kaestchen(page, 'Bad putzen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Bad putzen')).toBeVisible();
	await anwendung.stelleUhr('2027-01-05T23:59:59+01:00');
	await page.reload();
	await kaestchen(page, 'Bad putzen').click();
	await expect(offen).toHaveText([/Bad putzen\s*!\s*überfällig seit 3 Tagen/]);
	await expect(abschnitt(page, 'Erledigt')).toBeHidden();

	// Auch eine frühere Erledigung gilt danach wieder.
	await kaestchen(page, 'Bad putzen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Bad putzen')).toBeVisible();
	await anwendung.stelleUhr('2027-01-11T12:00:00+01:00');
	await page.reload();
	await kaestchen(page, 'Bad putzen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Bad putzen')).toBeVisible();
	await page.reload();
	await kaestchen(page, 'Bad putzen').click();
	await expect(offen).toHaveText([/Bad putzen\s*!\s*überfällig seit 2 Tagen/]);
});

test('Nach Mitternacht lässt sie sich auf der Seite von gestern nicht mehr öffnen', async ({
	page,
	anwendung
}) => {
	await anwendung.stelleUhr('2027-01-05T23:59:00+01:00');
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, bad);
	await reiter(page, 'Heute').click();
	await kaestchen(page, 'Bad putzen').click();
	// Erst nach dem Aktualisieren steht sie dort. Vorher käme mit der neuen Uhrzeit schon der nächste Tag.
	await expect(abschnitt(page, 'Erledigt').getByText('Bad putzen')).toBeVisible();
	await anwendung.stelleUhr('2027-01-06T00:00:00+01:00');
	await kaestchen(page, 'Bad putzen').click();

	await expect(page.getByRole('status')).toHaveText('Lässt sich nur am selben Tag wieder öffnen');
	await expect(page.getByText('Bad putzen')).toHaveCount(0);
	await reiter(page, 'Haushalt').click();
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/Bad putzen\s*fällig Sa\., 9\. Jan\./
	]);
});

test('Auf einer veralteten Seite zählt der Stand der Anwendung', async ({ page, anwendung }) => {
	await anwendung.stelleUhr('2027-01-05T12:00:00+01:00');
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, bad);
	await legeHausarbeitAn(page, { titel: 'Staubsaugen', start: '2027-01-06' });
	const veraltet = await page.context().newPage();
	await veraltet.goto('/');
	await kaestchen(page, 'Bad putzen').click();
	await expect(page.getByRole('status')).toContainText('Erledigt');

	// Am 7. ist sie schon erledigt und noch nicht wieder fällig.
	await anwendung.stelleUhr('2027-01-07T12:00:00+01:00');
	await kaestchen(veraltet, 'Bad putzen').click();
	await expect(veraltet.getByRole('status')).toHaveText('Noch nicht wieder fällig');
	await expect(veraltet.getByText('Bad putzen')).toHaveCount(0);

	// Auf der Seite vom 7. wäre erst der 13. an der Reihe, am 13. ist es aber der 20.
	await anwendung.stelleUhr('2027-01-13T12:00:00+01:00');
	await kaestchen(veraltet, 'Staubsaugen').click();
	await expect(veraltet.getByRole('status')).toContainText('Erledigt, wieder Mi., 20. Jan.');
});

test('Ein geänderter Rhythmus entfernt den überfälligen und den erledigten Stand', async ({
	page,
	anwendung
}) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, bad);
	await anwendung.stelleUhr('2027-01-11T12:00:00+01:00');
	await page.reload();
	await expect(reiter(page, 'Haushalt')).toHaveAccessibleName('Haushalt 1 überfällig');

	const aendere = async (anzahl: string, start: string) => {
		const formular = await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
		await formular.getByLabel('Rhythmus').fill(anzahl);
		await formular.getByLabel('Startdatum').fill(start);
		await formular.getByRole('button', { name: 'Speichern' }).click();
		await expect(formular).toBeHidden();
	};
	await aendere('2', '2027-01-11');
	await expect(reiter(page, 'Haushalt')).toHaveAccessibleName('Haushalt');
	await expect(abschnitt(page, 'Jetzt dran').getByRole('listitem')).toHaveText([/fällig heute/]);

	await kaestchen(page, 'Bad putzen').click();
	await expect(abschnitt(page, 'Jetzt dran').getByRole('listitem')).toHaveText([
		/wieder Mo\., 25\. Jan\./
	]);
	await aendere('3', '2027-01-16');
	await expect(abschnitt(page, 'Später').getByRole('listitem')).toHaveText([
		/fällig Sa\., 16\. Jan\. · alle 3 Wochen/
	]);
	await expect(page.getByRole('checkbox')).toHaveCount(0);
});

test('Scheitert das Speichern, springt nur ihr Kästchen zurück und ein Hinweis erscheint', async ({
	page
}) => {
	// Aufgabe und Hausarbeit haben beide die Kennung 1.
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await reiter(page, 'Haushalt').click();
	await legeHausarbeitAn(page, { titel: 'Bad putzen', start: '2026-12-31' });
	await reiter(page, 'Heute').click();
	let abbrechen = () => {};
	const freigabe = new Promise<void>((fertig) => (abbrechen = fertig));
	await page.route('**/*abhaken*', async (route) => {
		await freigabe;
		await route.abort();
	});

	await kaestchen(page, 'Bad putzen').click();
	await expect(kaestchen(page, 'Bad putzen')).toBeChecked();
	await expect(kaestchen(page, 'Zahnarzt anrufen')).not.toBeChecked();
	abbrechen();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(kaestchen(page, 'Bad putzen')).not.toBeChecked();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem').first()).toHaveText(
		/Bad putzen\s*!\s*überfällig seit gestern/
	);

	await page.unroute('**/*abhaken*');
	await kaestchen(page, 'Bad putzen').click();
	await expect(abschnitt(page, 'Erledigt').getByRole('listitem')).toHaveText([/Bad putzen/]);
	await expect(page.getByRole('status')).not.toContainText('Nicht gespeichert');
	await expect(kaestchen(page, 'Zahnarzt anrufen')).not.toBeChecked();
});

test('Ging beim Wiederöffnen nur die Antwort verloren, gelingt der zweite Versuch', async ({ page }) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, { titel: 'Bad putzen', start: '2026-12-31' });
	await reiter(page, 'Heute').click();
	await kaestchen(page, 'Bad putzen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Bad putzen')).toBeVisible();
	// Sonst kann der verspätete Stand das Kästchen schon vor dem zweiten Versuch öffnen.
	await nachgeladen(page);
	await page.route(
		'**/*oeffnen*',
		async (route) => {
			await route.fetch();
			await route.abort();
		},
		{ times: 1 }
	);
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');

	await kaestchen(page, 'Bad putzen').click();
	await expect(page.getByRole('status')).toHaveText('Wieder offen');
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveText([
		/überfällig seit gestern/
	]);
});

test('Solange das Abhaken gespeichert wird, öffnet sich das Formular nicht', async ({ page }) => {
	await page.goto('/haushalt');
	await legeHausarbeitAn(page, { titel: 'Bad putzen' });
	let abbrechen = () => {};
	const freigabe = new Promise<void>((fertig) => (abbrechen = fertig));
	await page.route('**/*abhaken*', async (route) => {
		await freigabe;
		await route.abort();
	});
	await kaestchen(page, 'Bad putzen').click();
	await expect(kaestchen(page, 'Bad putzen')).toBeChecked();
	await page.getByRole('listitem').getByRole('button', { name: 'Bad putzen' }).click();
	await expect(page.getByRole('status')).toHaveText('Wird noch gespeichert');
	await expect(page.getByRole('dialog')).toHaveCount(0);

	abbrechen();
	await expect(kaestchen(page, 'Bad putzen')).not.toBeChecked();
	await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
});

test.describe('Ohne JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('lassen sich Hausarbeiten abhaken und wieder öffnen', async ({ page, anwendung }) => {
		await page.request.post('/haushalt?/anlegen', {
			headers: { origin: anwendung.adresse },
			form: { ...bad, start: '2026-12-31', anzahl: '1', einheit: 'wochen' }
		});
		await page.goto('/');
		await kaestchen(page, 'Bad putzen').click();
		await expect(kaestchen(page, 'Bad putzen')).toBeChecked();
		await kaestchen(page, 'Bad putzen').click();
		await expect(kaestchen(page, 'Bad putzen')).not.toBeChecked();
	});
});
