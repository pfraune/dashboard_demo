import type { Page } from '@playwright/test';
import { expect, test } from './anwendung';

const abschnitt = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const reiter = (page: Page, name: string) =>
	page.getByRole('navigation').getByRole('link', { name });

async function legeAn(page: Page, titel: string, faellig?: string) {
	await page.getByLabel('Neue Aufgabe').fill(titel);
	if (faellig) await page.getByLabel('Fällig').selectOption(faellig);
	await page.getByRole('button', { name: 'Hinzufügen' }).click();
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('');
}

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
