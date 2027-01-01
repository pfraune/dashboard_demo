import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './anwendung';
import { abschnitt, kaestchen, legeAn } from './bedienung';

const seiten = ['/', '/aufgaben', '/haushalt'];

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
			const pruefe = async () => {
				const { violations, incomplete } = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
					.analyze();
				expect(violations).toEqual([]);
				// Was axe nicht beurteilen kann, soll nicht still durchgehen.
				expect(incomplete.filter(({ id }) => id === 'color-contrast')).toEqual([]);
			};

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

			// Und mit Überfälligem
			await anwendung.stelleUhr('2027-01-04T12:00:00+01:00');
			for (const seite of seiten) {
				await page.goto(seite);
				await pruefe();
			}
		});
	});
}
