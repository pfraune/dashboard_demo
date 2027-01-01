import { expect, test } from './anwendung';
import { abschnitt, kaestchen, legeAn, reiter } from './bedienung';

test('Ein Tipp auf das Kästchen hakt ab, auch vor dem Fälligkeitstag, und bleibt gespeichert', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Paket zur Post bringen', 'Morgen');

	for (const titel of ['Zahnarzt anrufen', 'Paket zur Post bringen']) {
		await kaestchen(page, titel).click();
		await expect(abschnitt(page, 'Erledigt').getByText(titel)).toBeVisible();
	}
	await page.reload();

	await expect(abschnitt(page, 'Erledigt').getByRole('listitem')).toHaveCount(2);
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveCount(0);
	await expect(abschnitt(page, 'Morgen').getByRole('listitem')).toHaveCount(0);
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeChecked();

	await reiter(page, 'Aufgaben').click();
	await expect(abschnitt(page, 'Erledigt').getByRole('listitem')).toHaveCount(2);
	await expect(abschnitt(page, 'Mit Datum').getByRole('listitem')).toHaveCount(0);
});

test('Nach dem Abhaken nimmt „Rückgängig“ es zurück und verschwindet nach kurzer Zeit', async ({
	page
}) => {
	await page.clock.install();
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const rueckgaengig = page.getByRole('button', { name: 'Rückgängig' });

	await kaestchen(page, 'Zahnarzt anrufen').click();
	await rueckgaengig.click();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Zahnarzt anrufen')).toBeVisible();
	await expect(kaestchen(page, 'Zahnarzt anrufen')).not.toBeChecked();
	await expect(rueckgaengig).toBeHidden();

	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(rueckgaengig).toBeVisible();
	await page.clock.fastForward(6_000);
	await expect(rueckgaengig).toBeHidden();
	await expect(abschnitt(page, 'Erledigt').getByText('Zahnarzt anrufen')).toBeVisible();
});

test('„Rückgängig“ wirkt auch nach dem Wechsel zu Haushalt', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
	await reiter(page, 'Haushalt').click();
	await expect(page.getByRole('heading', { name: 'Haushalt' })).toBeVisible();
	await page.getByRole('button', { name: 'Rückgängig' }).click();
	await expect(page.getByRole('status')).toHaveText('Wieder offen');
	await expect(page).toHaveURL('/haushalt');

	await reiter(page, 'Heute').click();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Zahnarzt anrufen')).toBeVisible();
});

test('Heute Erledigtes lässt sich bis Mitternacht mit dem alten Fälligkeitsdatum wieder öffnen', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await legeAn(page, 'Rechnung überweisen');
	await anwendung.stelleUhr('2027-01-04T00:00:00+01:00');
	await page.reload();
	await kaestchen(page, 'Rechnung überweisen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Rechnung überweisen')).toBeVisible();

	await anwendung.stelleUhr('2027-01-04T23:59:59+01:00');
	await page.reload();
	await kaestchen(page, 'Rechnung überweisen').click();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toContainText(
		'überfällig seit 3 Tagen'
	);
	await expect(abschnitt(page, 'Erledigt')).toBeHidden();
});

test('Nach Mitternacht ist Erledigtes ausgeblendet und lässt sich nicht mehr öffnen, ist aber noch gespeichert', async ({
	page,
	anwendung
}) => {
	await anwendung.stelleUhr('2027-01-01T23:59:00+01:00');
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Zahnarzt anrufen')).toBeVisible();

	await anwendung.stelleUhr('2027-01-02T00:00:00+01:00');
	// Die Seite von gestern ist noch offen.
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(page.getByRole('status')).toHaveText('Lässt sich nur am selben Tag wieder öffnen');
	await expect(page.getByRole('heading', { name: 'Heute, 2. Januar' })).toBeVisible();
	await expect(page.getByText('Zahnarzt anrufen')).toBeHidden();
	await reiter(page, 'Aufgaben').click();
	await expect(page.getByText('Keine Aufgaben mit Datum.')).toBeVisible();
	await expect(page.getByText('Zahnarzt anrufen')).toBeHidden();

	await anwendung.stelleUhr('2027-01-01T23:59:00+01:00');
	await page.reload();
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeChecked();
});

test('Überfälliges steht zuerst, ist markiert und wird am Reiter Aufgaben gezählt', async ({
	page,
	anwendung
}) => {
	await anwendung.stelleUhr('2027-01-04T12:00:00+01:00');
	await page.goto('/');
	await legeAn(page, 'Brot kaufen');
	await anwendung.stelleUhr('2027-01-03T12:00:00+01:00');
	await legeAn(page, 'Fenster ausmessen');
	await anwendung.stelleUhr('2027-01-01T12:00:00+01:00');
	await legeAn(page, 'Rechnung überweisen');
	await expect(reiter(page, 'Aufgaben')).toHaveText('Aufgaben');

	await anwendung.stelleUhr('2027-01-04T12:00:00+01:00');
	await page.reload();
	const zeilen = abschnitt(page, 'Zu erledigen').getByRole('listitem');
	await expect(zeilen).toHaveText([
		/Rechnung überweisen\s*!\s*überfällig seit 3 Tagen/,
		/Fenster ausmessen\s*!\s*überfällig seit gestern/,
		/^\s*Brot kaufen\s*$/
	]);

	for (const name of ['Heute', 'Haushalt', 'Aufgaben']) {
		await reiter(page, name).click();
		await expect(reiter(page, 'Aufgaben')).toHaveAccessibleName('Aufgaben 2 überfällig');
	}
	await expect(abschnitt(page, 'Mit Datum').getByRole('listitem').first()).toContainText(
		'überfällig seit 3 Tagen'
	);

	await kaestchen(page, 'Rechnung überweisen').click();
	await expect(reiter(page, 'Aufgaben')).toHaveAccessibleName('Aufgaben 1 überfällig');
	await kaestchen(page, 'Fenster ausmessen').click();
	await expect(reiter(page, 'Aufgaben')).toHaveAccessibleName('Aufgaben');
});

test('Scheitert das Speichern, springt das Kästchen zurück und ein Hinweis erscheint', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await page.getByLabel('Neue Aufgabe').fill('Geschenk für');
	let abbrechen = () => {};
	const freigabe = new Promise<void>((fertig) => (abbrechen = fertig));
	await page.route('**/*abhaken*', async (route) => {
		await freigabe;
		await route.abort();
	});

	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeChecked();
	// Der Hinweis ist auch nach einem Reiterwechsel zu sehen.
	await reiter(page, 'Haushalt').click();
	await expect(page.getByRole('heading', { name: 'Haushalt' })).toBeVisible();
	abbrechen();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');

	await reiter(page, 'Heute').click();
	await expect(kaestchen(page, 'Zahnarzt anrufen')).not.toBeChecked();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Geschenk für');

	await page.unroute('**/*abhaken*');
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(abschnitt(page, 'Erledigt').getByText('Zahnarzt anrufen')).toBeVisible();
	await expect(page.getByRole('status')).not.toContainText('Nicht gespeichert');
});

test('Scheitert „Rückgängig“, bleibt die Aufgabe erledigt und ein Hinweis erscheint', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(abschnitt(page, 'Erledigt')).toBeVisible();
	await page.route('**/*oeffnen*', (route) => route.abort());
	await page.getByRole('button', { name: 'Rückgängig' }).click();

	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeChecked();
});

test('Ein gleichzeitiger Erfolg verdeckt ein gescheitertes Speichern nicht', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Brot kaufen');
	const freigaben: (() => void)[] = [];
	await page.route('**/*abhaken*', async (route) => {
		const erste = freigaben.length === 0;
		await new Promise<void>((fertig) => freigaben.push(fertig));
		await (erste ? route.abort() : route.continue());
	});
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect.poll(() => freigaben.length).toBe(1);
	await kaestchen(page, 'Brot kaufen').click();
	await expect.poll(() => freigaben.length).toBe(2);

	freigaben[0]();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	freigaben[1]();
	await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
	await expect(page.getByRole('status')).toContainText('Nicht gespeichert, erneut versuchen');
	await expect(kaestchen(page, 'Zahnarzt anrufen')).not.toBeChecked();
	await expect(kaestchen(page, 'Brot kaufen')).toBeChecked();
});

test('Scheitert „Rückgängig“ vor dem Aktualisieren, bleibt das Kästchen abgehakt', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeVisible();
	// Nur das Abhaken kommt noch durch, die Seite lädt den neuen Stand nicht mehr.
	await page.route('**/*', (route) =>
		route.request().url().includes('abhaken') ? route.continue() : route.abort()
	);
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await page.getByRole('button', { name: 'Rückgängig' }).click();

	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeChecked();
});

test('Ein gescheitertes Speichern bleibt sichtbar, wenn gleich danach etwas anderes gelingt', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Brot kaufen');
	await page.route('**/*abhaken*', (route) => route.abort(), { times: 1 });
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');

	await kaestchen(page, 'Brot kaufen').click();
	await expect(page.getByRole('button', { name: 'Rückgängig' })).toBeVisible();
	await expect(page.getByRole('status')).toContainText('Nicht gespeichert, erneut versuchen');

	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(abschnitt(page, 'Erledigt').getByRole('listitem')).toHaveCount(2);
	await expect(page.getByRole('status')).not.toContainText('Nicht gespeichert');
});

test('Ein Reiterwechsel ohne Verbindung lässt Hinweis und Eingabe stehen', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await expect(kaestchen(page, 'Zahnarzt anrufen')).toBeVisible();
	await page.getByLabel('Neue Aufgabe').fill('Geschenk für');
	await page.route('**/*', (route) => route.abort());
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');

	await reiter(page, 'Haushalt').click();
	await expect(page.getByRole('status')).toContainText('Nicht geladen, erneut versuchen');
	await expect(page.getByRole('status')).toContainText('Nicht gespeichert, erneut versuchen');
	await expect(page.getByLabel('Neue Aufgabe')).toHaveValue('Geschenk für');

	await page.unroute('**/*');
	await reiter(page, 'Haushalt').click();
	await expect(page.getByRole('heading', { name: 'Haushalt' })).toBeVisible();
});

test.describe('Ohne JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('lassen sich Aufgaben abhaken und wieder öffnen', async ({ page }) => {
		await page.goto('/');
		await legeAn(page, 'Brot kaufen');
		await kaestchen(page, 'Brot kaufen').click();
		await expect(abschnitt(page, 'Erledigt').getByText('Brot kaufen')).toBeVisible();
		await kaestchen(page, 'Brot kaufen').click();
		await expect(abschnitt(page, 'Zu erledigen').getByText('Brot kaufen')).toBeVisible();
	});
});
