import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './anwendung';

const seiten = ['/', '/aufgaben', '/haushalt'];

for (const [design, hintergrund] of [
	['light', 'rgb(255, 255, 255)'],
	['dark', 'rgb(20, 20, 43)']
] as const) {
	test.describe(`Design ${design}`, () => {
		test.use({ colorScheme: design });

		test('folgt dem Gerät und erfüllt WCAG AA auf allen Reitern', async ({ page }) => {
			const pruefe = async () => {
				const { violations } = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
					.analyze();
				expect(violations).toEqual([]);
			};

			await page.goto('/');
			await expect(page.locator('body')).toHaveCSS('background-color', hintergrund);

			for (const [titel, faellig] of [
				['Zahnarzt anrufen', 'Heute'],
				['Paket zur Post bringen', 'Morgen'],
				['Fotos sichern', 'Ohne Datum']
			]) {
				await page.getByLabel('Neue Aufgabe').fill(titel);
				await page.getByLabel('Fällig').selectOption(faellig);
				await page.getByRole('button', { name: 'Hinzufügen' }).click();
				await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('');
			}
			// Einmal mit sichtbarer Meldung
			await expect(page.getByRole('status')).toHaveText('Aufgabe angelegt');
			await pruefe();

			for (const seite of seiten) {
				await page.goto(seite);
				await pruefe();
			}
		});
	});
}
