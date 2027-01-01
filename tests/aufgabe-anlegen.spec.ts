import { abschnitt, legeAn, reiter } from './bedienung';
import { expect, test } from './anwendung';

test('Eine neue Aufgabe ist auf Heute voreingestellt und nach Neuladen und Neustart noch da', async ({
	page,
	browser,
	anwendung
}) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Heute, 1. Januar' })).toBeVisible();

	await legeAn(page, 'Zahnarzt anrufen');
	const aufgabe = abschnitt(page, 'Zu erledigen').getByText('Zahnarzt anrufen');
	await expect(aufgabe).toBeVisible();

	await page.reload();
	await expect(aufgabe).toBeVisible();

	// Ein neuer Browserkontext, weil WebKit sonst Verbindungen zur beendeten Anwendung weiterverwendet.
	await page.context().close();
	await anwendung.stoppe();
	await anwendung.starte();
	const andererBrowser = await (await browser.newContext()).newPage();
	await andererBrowser.goto('/');
	await expect(
		abschnitt(andererBrowser, 'Zu erledigen').getByText('Zahnarzt anrufen')
	).toBeVisible();
	await andererBrowser.context().close();
});

test('Eine Aufgabe für morgen steht unter „Morgen“ und am nächsten Tag unter „Zu erledigen“', async ({
	page,
	anwendung
}) => {
	await anwendung.stelleUhr('2027-01-01T23:59:00+01:00');
	await page.goto('/');
	await legeAn(page, 'Paket zur Post bringen', 'Morgen');

	await expect(abschnitt(page, 'Morgen').getByText('Paket zur Post bringen')).toBeVisible();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Paket zur Post bringen')).toBeHidden();

	await anwendung.stelleUhr('2027-01-02T00:00:00+01:00');
	await page.reload();

	await expect(page.getByRole('heading', { name: 'Heute, 2. Januar' })).toBeVisible();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Paket zur Post bringen')).toBeVisible();
	await expect(abschnitt(page, 'Morgen').getByText('Paket zur Post bringen')).toBeHidden();
});

test('„Heute“ meint auch auf einer gestern geöffneten Seite den aktuellen Tag', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await anwendung.stelleUhr('2027-01-02T08:00:00+01:00');
	await legeAn(page, 'Brot kaufen');

	await expect(page.getByRole('heading', { name: 'Heute, 2. Januar' })).toBeVisible();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Brot kaufen')).toBeVisible();
});

test('Eine Aufgabe ohne Datum steht nur im Reiter Aufgaben', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Fotos sichern', 'Ohne Datum');
	await expect(page.getByRole('status')).toHaveText('Aufgabe angelegt');
	await expect(page.getByText('Fotos sichern')).toBeHidden();

	await reiter(page, 'Aufgaben').click();
	await expect(abschnitt(page, 'Ohne Datum').getByText('Fotos sichern')).toBeVisible();
	await expect(abschnitt(page, 'Mit Datum').getByText('Fotos sichern')).toBeHidden();
});

test('Im Reiter Aufgaben lässt sich eine Aufgabe anlegen, voreingestellt auf Heute', async ({
	page
}) => {
	await page.goto('/aufgaben');
	await legeAn(page, 'Rechnung überweisen');
	const aufgabe = abschnitt(page, 'Mit Datum').getByRole('listitem');
	await expect(aufgabe).toContainText('Rechnung überweisen');
	await expect(aufgabe).toContainText('heute');

	await reiter(page, 'Heute').click();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Rechnung überweisen')).toBeVisible();
});

test('Ein leerer Titel wird nicht angelegt', async ({ page }) => {
	await page.goto('/');
	for (const titel of ['', '   ']) {
		await page.getByLabel('Neue Aufgabe').fill(titel);
		await page.getByRole('button', { name: 'Hinzufügen' }).click();
		await expect(page.getByRole('status')).toHaveText('Bitte einen Titel eingeben');
		await page.reload();
		await expect(page.getByRole('listitem')).toHaveCount(0);
	}
});

test('Scheitert das Speichern, bleibt der Text stehen und ein Hinweis erscheint', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await anwendung.stoppe();
	await page.getByLabel('Neue Aufgabe').fill('Reifendruck prüfen');
	await page.getByRole('button', { name: 'Hinzufügen' }).click();

	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Reifendruck prüfen');
});

test('Antwortet die Anwendung nicht, erscheint ein Hinweis und ein neuer Versuch ist möglich', async ({
	page
}) => {
	await page.clock.install();
	await page.goto('/');
	await page.route('**/*anlegen*', () => {});
	await page.getByLabel('Neue Aufgabe').fill('Reifendruck prüfen');
	const hinzufuegen = page.getByRole('button', { name: 'Hinzufügen' });
	await hinzufuegen.click();
	await hinzufuegen.click();
	await expect(page.getByRole('status')).toHaveText('Wird noch gespeichert');

	await page.clock.fastForward(20_000);
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');

	await page.unroute('**/*anlegen*');
	await hinzufuegen.click();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Reifendruck prüfen')).toBeVisible();
});

test('Wer während des Speicherns den Reiter wechselt, bleibt dort und sieht die neue Aufgabe', async ({
	page
}) => {
	await page.goto('/');
	let weiter = () => {};
	const freigabe = new Promise<void>((fertig) => (weiter = fertig));
	await page.route('**/*anlegen*', async (route) => {
		await freigabe;
		await route.continue();
	});
	await page.getByLabel('Neue Aufgabe').fill('Zahnarzt anrufen');
	await page.getByRole('button', { name: 'Hinzufügen' }).click();
	await reiter(page, 'Aufgaben').click();
	await expect(page.getByRole('heading', { name: 'Aufgaben' })).toBeVisible();
	weiter();

	await expect(page.getByRole('status')).toHaveText('Aufgabe angelegt');
	await expect(abschnitt(page, 'Mit Datum').getByText('Zahnarzt anrufen')).toBeVisible();
	await expect(page).toHaveURL('/aufgaben');
});

test('Begonnener Text übersteht den Wechsel zu Haushalt', async ({ page }) => {
	await page.goto('/');
	await page.getByLabel('Neue Aufgabe').fill('Geschenk für');
	await reiter(page, 'Haushalt').click();
	await expect(page.getByLabel('Neue Aufgabe')).toBeHidden();
	await reiter(page, 'Aufgaben').click();
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Geschenk für');
});

test('Eingaben vor dem Laden des Skripts bleiben erhalten', async ({ page }) => {
	let weiter = () => {};
	const freigabe = new Promise<void>((fertig) => (weiter = fertig));
	await page.route('**/*.js', async (route) => {
		await freigabe;
		await route.continue();
	});
	await page.goto('/', { waitUntil: 'commit' });
	await page.getByLabel('Neue Aufgabe').fill('Fotos sichern');
	await page.getByLabel('Fällig').selectOption('Ohne Datum');
	weiter();
	await page.waitForLoadState('networkidle');

	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Fotos sichern');
	await expect(page.getByLabel('Fällig')).toHaveValue('ohne');
});

test('Der Reiter Haushalt zeigt einen leeren Zustand ohne Eingabezeile', async ({ page }) => {
	await page.goto('/');
	await reiter(page, 'Haushalt').click();

	await expect(page.getByRole('heading', { name: 'Haushalt' })).toBeVisible();
	await expect(page.getByText('Noch keine Hausarbeiten')).toBeVisible();
	await expect(page.getByLabel('Neue Aufgabe')).toBeHidden();
	await expect(reiter(page, 'Haushalt')).toHaveAttribute('aria-current', 'page');
});

test.describe('Ohne JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('legt die Anwendung Aufgaben an und lehnt leere Titel selbst ab', async ({ page }) => {
		await page.goto('/');
		await page.getByLabel('Neue Aufgabe').fill('   ');
		await page.getByRole('button', { name: 'Hinzufügen' }).click();
		await expect(page.getByRole('status')).toHaveText('Bitte einen Titel eingeben');
		await expect(page.getByRole('listitem')).toHaveCount(0);

		await page.getByLabel('Neue Aufgabe').fill('Brot kaufen');
		await page.getByRole('button', { name: 'Hinzufügen' }).click();
		await expect(abschnitt(page, 'Zu erledigen').getByText('Brot kaufen')).toBeVisible();
	});
});
