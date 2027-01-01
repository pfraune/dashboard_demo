import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './anwendung';
import { abschnitt, kaestchen, legeAn, legeHausarbeitAn, oeffneFormular } from './bedienung';

const seiten = ['/', '/aufgaben', '/haushalt'];

async function pruefeKontraste(page: Page) {
	const { violations, incomplete } = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
		.analyze();
	expect(violations).toEqual([]);
	// Was axe nicht beurteilen kann, soll nicht still durchgehen.
	expect(incomplete.filter(({ id }) => id === 'color-contrast')).toEqual([]);
}

for (const [design, hintergrund] of [
	['light', 'rgb(255, 255, 255)'],
	['dark', 'rgb(20, 20, 43)']
] as const) {
	test.describe(`Design ${design}`, () => {
		test.use({ colorScheme: design });

		test('folgt dem Gerät und erfüllt WCAG AA auf allen Reitern', async ({
			page,
			anwendung
		}) => {
			const pruefe = () => pruefeKontraste(page);

			await page.goto('/');
			await expect(page.locator('body')).toHaveCSS('background-color', hintergrund);

			for (const [titel, faellig] of [
				['Zahnarzt anrufen', 'Heute'],
				['Paket zur Post bringen', 'Morgen'],
				['Fotos sichern', 'Ohne Datum']
			]) {
				await legeAn(page, titel, faellig);
			}
			// Einmal mit sichtbarer Meldung
			await expect(page.getByRole('status')).toHaveText('Aufgabe angelegt');
			await pruefe();

			// Einmal mit „Rückgängig“ und Erledigtem
			await legeAn(page, 'Brot kaufen', 'Heute');
			await kaestchen(page, 'Brot kaufen').click();
			await expect(abschnitt(page, 'Erledigt')).toBeVisible();
			await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
			await pruefe();

			for (const seite of seiten) {
				await page.goto(seite);
				await pruefe();
			}

			// Das Formular mit Notiz, Rückfrage und Meldung
			await page.goto('/aufgaben');
			const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
			await formular.getByLabel('Notiz').fill('Kontrolltermin ausmachen');
			await pruefe();
			await formular.getByRole('button', { name: 'Löschen' }).click();
			await expect(formular.getByRole('button', { name: 'Wirklich löschen?' })).toBeEnabled();
			await page.route('**/*aendern*', (route) => route.abort());
			await formular.getByRole('button', { name: 'Speichern' }).click();
			await expect(formular.getByRole('alert')).toBeVisible();
			await pruefe();
			await page.unroute('**/*aendern*');
			const nachgeladen = page.waitForResponse('**/__data.json*');
			await formular.getByRole('button', { name: 'Speichern' }).click();
			await expect(page.getByRole('listitem').getByText('Kontrolltermin ausmachen')).toBeVisible();
			// Sonst unterbricht der nächste Seitenaufruf das Nachladen, und SvelteKit ruft die alte Seite neu auf.
			await (await nachgeladen).finished();

			// Und mit Überfälligem samt Notiz
			await anwendung.stelleUhr('2027-01-04T12:00:00+01:00');
			for (const seite of seiten) {
				await page.goto(seite);
				await pruefe();
			}
		});

		test('erfüllt WCAG AA auch mit Hausarbeiten und ihrem Formular', async ({ page }) => {
			await page.goto('/haushalt');
			await legeHausarbeitAn(page, { titel: 'Müll rausstellen', start: '2026-12-31' });
			await legeHausarbeitAn(page, { titel: 'Staubsaugen' });
			await legeHausarbeitAn(page, { titel: 'Bad putzen', start: '2027-01-02' });
			await kaestchen(page, 'Staubsaugen').click();
			await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
			for (const seite of ['/haushalt', '/']) {
				await page.goto(seite);
				await expect(page.getByRole('listitem')).toHaveCount(3);
				await expect(kaestchen(page, 'Staubsaugen')).toBeChecked();
				await pruefeKontraste(page);
			}
			const formular = await oeffneFormular(page, 'Bad putzen', 'Hausarbeit');
			await formular.getByLabel('Rhythmus').fill('');
			await formular.getByRole('button', { name: 'Speichern' }).click();
			await expect(formular.getByRole('alert')).toBeVisible();
			await pruefeKontraste(page);
		});
	});
}
