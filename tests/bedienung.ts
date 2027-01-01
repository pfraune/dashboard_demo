import { expect, type Page } from '@playwright/test';

export const abschnitt = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
export const reiter = (page: Page, name: string) =>
	page.getByRole('navigation').getByRole('link', { name });

export async function legeAn(page: Page, titel: string, faellig?: string) {
	await page.getByLabel('Neue Aufgabe').fill(titel);
	if (faellig) await page.getByLabel('Fällig').selectOption(faellig);
	await page.getByRole('button', { name: 'Hinzufügen' }).click();
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('');
}

export const kaestchen = (page: Page, titel: string) =>
	page.getByRole('checkbox', { name: titel, exact: true });
