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

/** Tippt auf den Text eines Eintrags und liefert das Formular, das sich öffnet. */
export async function oeffneFormular(page: Page, titel: string, art = 'Aufgabe') {
	await page.getByRole('listitem').getByRole('button', { name: titel }).click();
	const formular = page.getByRole('dialog', { name: `${art} ändern` });
	await expect(formular).toBeVisible();
	return formular;
}

/** Legt im Reiter Haushalt eine Hausarbeit an. Ohne Angaben gilt die Voreinstellung: jede Woche ab heute. */
export async function legeHausarbeitAn(
	page: Page,
	{
		titel,
		anzahl,
		einheit,
		start
	}: { titel: string; anzahl?: number; einheit?: 'Tage' | 'Wochen' | 'Monate'; start?: string }
) {
	await page.getByRole('button', { name: 'Neue Hausarbeit' }).click();
	const formular = page.getByRole('dialog', { name: 'Neue Hausarbeit' });
	await formular.getByLabel('Titel').fill(titel);
	if (anzahl) await formular.getByLabel('Rhythmus').fill(String(anzahl));
	if (einheit) await formular.getByLabel('Einheit').selectOption(einheit);
	if (start) await formular.getByLabel('Startdatum').fill(start);
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('listitem').filter({ hasText: titel })).toBeVisible();
}
