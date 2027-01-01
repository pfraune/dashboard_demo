import type { Page } from '@playwright/test';
import { expect, test } from './anwendung';
import { abschnitt, kaestchen, legeAn, oeffneFormular, reiter } from './bedienung';

/** Stellt nach, dass das Dashboard in den Hintergrund geht oder wieder nach vorn kommt. */
const stelleSichtbarkeit = (page: Page, zustand: 'hidden' | 'visible') =>
	page.evaluate((zustand) => {
		Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => zustand });
		document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
	}, zustand);

test('Kommt das Dashboard nach vorn, zeigt es den aktuellen Tag und behält begonnene Eingaben', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await legeAn(page, 'Paket zur Post bringen', 'Morgen');
	await page.getByLabel('Neue Aufgabe').fill('Geschenk für');
	await page.getByLabel('Fällig').selectOption('Ohne Datum');
	await stelleSichtbarkeit(page, 'hidden');
	await anwendung.stelleUhr('2027-01-03T07:00:00+01:00');
	await stelleSichtbarkeit(page, 'visible');

	await expect(page.getByRole('heading', { name: 'Heute, 3. Januar' })).toBeVisible();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toContainText(
		'überfällig seit gestern'
	);
	await expect(reiter(page, 'Aufgaben')).toHaveAccessibleName('Aufgaben 1 überfällig');
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Geschenk für');
	await expect(page.getByLabel('Fällig')).toHaveValue('ohne');
});

test('Kommt das Dashboard nach vorn, bleibt das offene Formular mit allen Eingaben stehen', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await legeAn(page, 'Paket zur Post bringen', 'Morgen');
	const formular = await oeffneFormular(page, 'Paket zur Post bringen');
	await formular.getByLabel('Notiz').fill('Rückschein');
	await stelleSichtbarkeit(page, 'hidden');
	await anwendung.stelleUhr('2027-01-03T07:00:00+01:00');
	await stelleSichtbarkeit(page, 'visible');

	// Die Überschrift liegt hinter dem Formular.
	await expect(page.locator('h1')).toHaveText('Heute, 3. Januar');
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-02');
	await expect(formular.getByLabel('Notiz')).toHaveValue('Rückschein');
	await formular.getByRole('button', { name: 'Morgen' }).click();
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-04');
});

test('Ohne Verbindung bleiben Seite und Eingaben stehen, danach erscheint der aktuelle Tag von selbst', async ({
	page,
	anwendung
}) => {
	await page.clock.install();
	await page.goto('/');
	await page.getByLabel('Neue Aufgabe').fill('Geschenk für');
	await stelleSichtbarkeit(page, 'hidden');
	await anwendung.stelleUhr('2027-01-02T07:00:00+01:00');
	await page.route('**/*', (route) => route.abort());
	const gescheitert = page.waitForEvent('requestfailed', (anfrage) => anfrage.method() === 'HEAD');
	await stelleSichtbarkeit(page, 'visible');
	await gescheitert;
	await expect(page.getByRole('heading', { name: 'Heute, 1. Januar' })).toBeVisible();

	await page.unroute('**/*');
	await page.clock.fastForward(6_000);
	await expect(page.getByRole('heading', { name: 'Heute, 2. Januar' })).toBeVisible();
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Geschenk für');
});

test('Bleibt das Dashboard über Mitternacht offen, zeigt es danach den neuen Tag', async ({
	page,
	anwendung
}) => {
	await anwendung.stelleUhr('2027-01-01T23:59:30+01:00');
	await page.clock.install({ time: '2027-01-01T23:59:30+01:00' });
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(abschnitt(page, 'Erledigt')).toBeVisible();

	await anwendung.stelleUhr('2027-01-02T00:00:30+01:00');
	await page.clock.fastForward(61_000);
	await expect(page.getByRole('heading', { name: 'Heute, 2. Januar' })).toBeVisible();
	await expect(abschnitt(page, 'Erledigt')).toBeHidden();
});
