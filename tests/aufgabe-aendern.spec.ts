import { expect, test } from './anwendung';
import { abschnitt, kaestchen, legeAn, oeffneFormular, reiter } from './bedienung';

test('Ein Tipp auf den Text öffnet das Formular, dort lassen sich Titel, Datum und Notiz ändern', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufn');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufn');
	await expect(formular.getByLabel('Titel')).toHaveValue('Zahnarzt anrufn');
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-01');
	await expect(formular.getByLabel('Notiz')).toHaveValue('');

	await formular.getByLabel('Titel').fill('Zahnarzt anrufen');
	await formular.getByLabel('Fällig').fill('2027-01-08');
	await formular.getByLabel('Notiz').fill('Kontrolltermin ausmachen');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('status')).toHaveText('Gespeichert');
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveCount(0);

	await reiter(page, 'Aufgaben').click();
	await expect(page.getByRole('heading', { name: 'Aufgaben' })).toBeVisible();
	await page.reload();
	const aufgabe = abschnitt(page, 'Mit Datum').getByRole('listitem');
	await expect(aufgabe).toHaveText(
		/^\s*Zahnarzt anrufen\s*Fr\., 8\. Jan\.\s*Kontrolltermin ausmachen\s*$/
	);

	// Das Formular zeigt beim nächsten Mal den gespeicherten Stand, und die Notiz lässt sich leeren.
	await oeffneFormular(page, 'Zahnarzt anrufen');
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-08');
	await expect(formular.getByLabel('Notiz')).toHaveValue('Kontrolltermin ausmachen');
	await formular.getByLabel('Notiz').fill('');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(aufgabe).toHaveText(/^\s*Zahnarzt anrufen\s*Fr\., 8\. Jan\.\s*$/);
});

test('Eine überfällige Aufgabe lässt sich mit einem Tipp verschieben oder vom Datum befreien', async ({
	page,
	anwendung
}) => {
	await page.goto('/');
	await legeAn(page, 'Rechnung überweisen');
	await anwendung.stelleUhr('2027-01-04T12:00:00+01:00');
	await page.reload();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toContainText('überfällig');

	const formular = await oeffneFormular(page, 'Rechnung überweisen');
	await formular.getByRole('button', { name: 'Heute' }).click();
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-04');
	await formular.getByRole('button', { name: 'Morgen' }).click();
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-05');
	await expect(formular.getByRole('button', { name: 'Morgen' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(abschnitt(page, 'Morgen').getByText('Rechnung überweisen')).toBeVisible();
	await expect(reiter(page, 'Aufgaben')).toHaveAccessibleName('Aufgaben');

	await oeffneFormular(page, 'Rechnung überweisen');
	await formular.getByRole('button', { name: 'Ohne Datum' }).click();
	await expect(formular.getByLabel('Fällig')).toHaveValue('');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await reiter(page, 'Aufgaben').click();
	await expect(abschnitt(page, 'Ohne Datum').getByText('Rechnung überweisen')).toBeVisible();
	await expect(abschnitt(page, 'Mit Datum').getByRole('listitem')).toHaveCount(0);
});

test('Abbrechen verwirft die Änderungen', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Titel').fill('Etwas anderes');
	await formular.getByLabel('Notiz').fill('Verworfen');
	await formular.getByRole('button', { name: 'Ohne Datum' }).click();
	await formular.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(formular).toBeHidden();

	await page.reload();
	await expect(abschnitt(page, 'Zu erledigen').getByRole('listitem')).toHaveText(
		/^\s*Zahnarzt anrufen\s*$/
	);
	await oeffneFormular(page, 'Zahnarzt anrufen');
	await expect(formular.getByLabel('Titel')).toHaveValue('Zahnarzt anrufen');
	await expect(formular.getByLabel('Notiz')).toHaveValue('');
});

test('Ein leerer Titel wird nicht gespeichert', async ({ page, anwendung }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	for (const titel of ['', '   ']) {
		await formular.getByLabel('Titel').fill(titel);
		await formular.getByRole('button', { name: 'Speichern' }).click();
		await expect(formular.getByRole('alert')).toHaveText('Bitte einen Titel eingeben');
		await expect(formular.getByLabel('Titel')).toBeFocused();
	}
	await page.reload();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Zahnarzt anrufen')).toBeVisible();

	// Auch die Anwendung selbst lehnt ihn ab, ebenso ein Datum, das es nicht gibt.
	for (const eingaben of [
		{ titel: '  ', faellig: '' },
		{ titel: 'Neu', faellig: '2027-02-30' }
	]) {
		await page.request.post('/aufgaben?/aendern', {
			headers: { origin: anwendung.adresse },
			form: { id: '1', notiz: '', ...eingaben }
		});
	}
	await page.reload();
	await expect(abschnitt(page, 'Zu erledigen').getByText('Zahnarzt anrufen')).toBeVisible();
});

test('Scheitert das Speichern, bleibt das Formular mit allen Eingaben offen und zeigt den Fehler', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Titel').fill('Zahnarzt fragen');
	await formular.getByLabel('Fällig').fill('2027-01-08');
	await formular.getByLabel('Notiz').fill('Kontrolltermin');
	await page.route('**/*', (route) => route.abort());
	await formular.getByRole('button', { name: 'Speichern' }).click();

	await expect(formular.getByRole('alert')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(formular.getByLabel('Titel')).toHaveValue('Zahnarzt fragen');
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-08');
	await expect(formular.getByLabel('Notiz')).toHaveValue('Kontrolltermin');
	// Nicht zusätzlich hinter dem Formular
	await expect(page.getByRole('status')).not.toContainText('Nicht gespeichert');

	await page.unroute('**/*');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await reiter(page, 'Aufgaben').click();
	await expect(abschnitt(page, 'Mit Datum').getByRole('listitem')).toHaveText(
		/Zahnarzt fragen\s*Fr\., 8\. Jan\.\s*Kontrolltermin/
	);
});

test('Nach einem Fehler und Abbrechen öffnet sich das Formular ohne alte Meldung', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await page.route('**/*aendern*', (route) => route.abort());
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular.getByRole('alert')).toBeVisible();
	await formular.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('status')).not.toContainText('Nicht gespeichert');

	await oeffneFormular(page, 'Zahnarzt anrufen');
	await expect(formular.getByRole('alert')).toBeHidden();
});

test('Während des Speicherns bleibt das Formular offen, auch beim Tipp auf Abbrechen', async ({
	page
}) => {
	await page.clock.install();
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	let anfragen = 0;
	await page.route('**/*aendern*', () => void anfragen++);
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Titel').fill('Zahnarzt fragen');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	for (const knopf of ['Speichern', 'Abbrechen']) {
		await formular.getByRole('button', { name: knopf }).click();
		await expect(formular.getByRole('alert')).toHaveText('Wird noch gespeichert');
	}
	await page.keyboard.press('Escape');
	await expect(formular).toBeVisible();
	// Manche Browser schließen nach wiederholtem Zurück trotzdem.
	await formular.evaluate((dialog: HTMLDialogElement) => dialog.close());
	await expect(formular).toBeVisible();
	// Was jetzt noch getippt würde, wäre nicht mitgespeichert.
	await expect(formular.getByLabel('Titel')).not.toBeEditable();
	await expect(formular.getByLabel('Fällig')).not.toBeEditable();
	await expect(formular.getByLabel('Notiz')).not.toBeEditable();
	await formular.getByRole('button', { name: 'Ohne Datum' }).click();
	await expect(formular.getByLabel('Fällig')).toHaveValue('2027-01-01');
	expect(anfragen).toBe(1);

	await page.clock.fastForward(20_000);
	await expect(formular.getByRole('alert')).toHaveText('Nicht gespeichert, erneut versuchen');
	await expect(formular.getByLabel('Titel')).toHaveValue('Zahnarzt fragen');
	await expect(formular.getByLabel('Titel')).toBeEditable();
	await formular.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(formular).toBeHidden();
});

test('Löschen verlangt eine Rückfrage und ist endgültig', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Brot kaufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	// Ein Doppeltipp ist noch keine Bestätigung.
	await formular.getByRole('button', { name: 'Löschen' }).dblclick();
	await expect(formular.getByRole('button', { name: 'Wirklich löschen?' })).toBeVisible();
	await formular.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(formular).toBeHidden();
	await page.reload();
	await expect(page.getByRole('listitem')).toHaveCount(2);

	// Nach dem Abbrechen wird wieder gefragt.
	await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByRole('button', { name: 'Löschen', exact: true }).click();
	await formular.getByRole('button', { name: 'Wirklich löschen?' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('status')).toHaveText('Gelöscht');
	await expect(page.getByRole('listitem')).toHaveText([/Brot kaufen/]);

	await page.reload();
	await expect(page.getByRole('listitem')).toHaveText([/Brot kaufen/]);
});

test('Die Eingabetaste speichert, auch wenn nach dem Löschen gefragt ist', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByRole('button', { name: 'Löschen' }).click();
	await expect(formular.getByRole('button', { name: 'Wirklich löschen?' })).toBeEnabled();
	await formular.getByLabel('Titel').fill('Zahnarzt fragen');
	await formular.getByLabel('Titel').press('Enter');

	await expect(page.getByRole('status')).toHaveText('Gespeichert');
	await expect(page.getByRole('listitem')).toHaveText([/Zahnarzt fragen/]);
});

test('Scheitert das Löschen, bleibt das Formular mit allen Eingaben offen', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Notiz').fill('Kontrolltermin');
	await page.route('**/*loeschen*', (route) => route.abort());
	await formular.getByRole('button', { name: 'Löschen' }).click();
	await formular.getByRole('button', { name: 'Wirklich löschen?' }).click();

	await expect(formular.getByRole('alert')).toHaveText('Nicht gelöscht, erneut versuchen');
	await expect(formular.getByLabel('Notiz')).toHaveValue('Kontrolltermin');
	await page.unroute('**/*loeschen*');
	await formular.getByRole('button', { name: 'Wirklich löschen?' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('listitem')).toHaveCount(0);
});

test('Ist die Aufgabe anderswo schon gelöscht, bleiben die Eingaben stehen und ein Hinweis erscheint', async ({
	page,
	context
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Notiz').fill('Kontrolltermin');

	const andereSeite = await context.newPage();
	await andereSeite.goto('/');
	const anderesFormular = await oeffneFormular(andereSeite, 'Zahnarzt anrufen');
	await anderesFormular.getByRole('button', { name: 'Löschen' }).click();
	await anderesFormular.getByRole('button', { name: 'Wirklich löschen?' }).click();
	await expect(andereSeite.getByRole('listitem')).toHaveCount(0);

	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular.getByRole('alert')).toHaveText('Diese Aufgabe gibt es nicht mehr');
	await expect(page.getByRole('listitem')).toHaveCount(0);
	await expect(formular.getByLabel('Notiz')).toHaveValue('Kontrolltermin');
});

test('Gespeichertes und Gelöschtes gilt sofort, auch wenn das Nachladen scheitert', async ({ page }) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Brot kaufen');
	await expect(page.getByRole('listitem')).toHaveCount(2);
	// Nur Ändern und Löschen kommen noch durch, die Seite lädt den neuen Stand nicht mehr.
	await page.route('**/*', (route) =>
		/aendern|loeschen/.test(route.request().url()) ? route.continue() : route.abort()
	);
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Notiz').fill('Kontrolltermin');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await oeffneFormular(page, 'Zahnarzt anrufen');
	await expect(formular.getByLabel('Notiz')).toHaveValue('Kontrolltermin');
	await formular.getByLabel('Titel').fill('Zahnarzt fragen');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();

	await oeffneFormular(page, 'Brot kaufen');
	await formular.getByRole('button', { name: 'Löschen' }).click();
	await formular.getByRole('button', { name: 'Wirklich löschen?' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('listitem')).toHaveText([/Zahnarzt fragen\s*Kontrolltermin/]);

	await page.unroute('**/*');
	await page.reload();
	await expect(page.getByRole('listitem')).toHaveText([/Zahnarzt fragen\s*Kontrolltermin/]);
});

test('Geht nur die Antwort verloren, zeigt die Liste nach dem Abbrechen, was gespeichert ist', async ({
	page
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Titel').fill('Zahnarzt fragen');
	await page.route('**/*aendern*', async (route) => {
		await route.fetch();
		await route.abort();
	});
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular.getByRole('alert')).toHaveText('Nicht gespeichert, erneut versuchen');
	await formular.getByRole('button', { name: 'Abbrechen' }).click();
	await expect(page.getByRole('listitem')).toHaveText([/Zahnarzt fragen/]);
});

test('Ein Fehler beim Abhaken bleibt sichtbar, wenn inzwischen ein Formular gespeichert wird', async ({
	page
}) => {
	await page.clock.install();
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await legeAn(page, 'Brot kaufen');
	await page.route('**/*abhaken*', (route) => route.abort());
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(page.getByRole('status')).toHaveText('Nicht gespeichert, erneut versuchen');
	const formular = await oeffneFormular(page, 'Brot kaufen');
	await page.clock.fastForward(6_000);
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular).toBeHidden();
	await expect(page.getByRole('status')).toContainText('Gespeichert');
	await expect(page.getByRole('status')).toContainText('Nicht gespeichert, erneut versuchen');
});

test('Endgültig Erledigtes lässt sich auf einer gestern geöffneten Seite weder ändern noch löschen', async ({
	page,
	anwendung
}) => {
	await anwendung.stelleUhr('2027-01-01T23:59:00+01:00');
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	await kaestchen(page, 'Zahnarzt anrufen').click();
	await expect(abschnitt(page, 'Erledigt')).toBeVisible();
	const formular = await oeffneFormular(page, 'Zahnarzt anrufen');
	await formular.getByLabel('Titel').fill('Etwas anderes');
	await anwendung.stelleUhr('2027-01-02T00:01:00+01:00');
	await formular.getByRole('button', { name: 'Speichern' }).click();
	await expect(formular.getByRole('alert')).toHaveText('Diese Aufgabe ist endgültig erledigt');
	await formular.getByRole('button', { name: 'Löschen' }).click();
	await formular.getByRole('button', { name: 'Wirklich löschen?' }).click();
	await expect(formular.getByRole('alert')).toHaveText('Diese Aufgabe ist endgültig erledigt');

	await anwendung.stelleUhr('2027-01-01T23:59:00+01:00');
	await page.reload();
	await expect(abschnitt(page, 'Erledigt').getByText('Zahnarzt anrufen')).toBeVisible();
});
