import type { APIRequestContext } from '@playwright/test';
import { expect, konto, test, type Anwendung } from './anwendung';
import { legeAn } from './bedienung';

/** Fragt Seite, Daten und Speichern an, so wie es Tailscale Serve mit diesem Konto täte. */
async function antworten(
	request: APIRequestContext,
	{ adresse }: Anwendung,
	angabe: Record<string, string> = {}
) {
	const alle = [
		await request.get('/', { headers: angabe }),
		await request.get('/__data.json', { headers: angabe }),
		await request.post('/?/anlegen', {
			headers: { ...angabe, origin: adresse },
			form: { titel: 'Untergeschoben', faellig: 'heute' }
		}),
		await request.get('/gibt-es-nicht', { headers: angabe })
	];
	return Promise.all(
		alle.map(async (antwort) => ({ status: antwort.status(), text: await antwort.text() }))
	);
}

test.describe('Ohne Kontoangabe', () => {
	test.use({ extraHTTPHeaders: {} });

	test('wird jede Anfrage abgelehnt, auch für Daten und zum Speichern', async ({
		anwendung,
		request
	}) => {
		for (const { status, text } of await antworten(request, anwendung)) {
			expect(status).toBe(403);
			expect(text).toBe('Kein Zugang: Die Anfrage nennt kein Tailscale-Konto.');
		}
	});
});

test('Ein fremdes Konto wird abgelehnt, auch für Daten und zum Speichern', async ({
	page,
	anwendung,
	request
}) => {
	await page.goto('/');
	await legeAn(page, 'Zahnarzt anrufen');
	for (const fremd of ['fremd@example.com', `x${konto}`, `${konto}.example.org`, ',', ' ']) {
		const angabe = { 'Tailscale-User-Login': fremd };
		for (const { status, text } of await antworten(request, anwendung, angabe)) {
			expect(status).toBe(403);
			expect(text).toContain('Kein Zugang');
			expect(text).not.toContain('Zahnarzt');
		}
	}
	await page.reload();
	await expect(page.getByText('Zahnarzt anrufen')).toBeVisible();
	await expect(page.getByText('Untergeschoben')).toBeHidden();
});

test('Die Liste darf mehrere Konten enthalten, Groß- und Kleinschreibung ist egal', async ({
	anwendung,
	request
}) => {
	await anwendung.stoppe();
	await anwendung.starte({ DASHBOARD_KONTEN: 'eins@example.com, Zwei@Example.com' });
	for (const [angabe, status] of [
		['eins@example.com', 200],
		['zwei@example.com', 200],
		[konto, 403]
	] as const) {
		const antwort = await request.get('/', { headers: { 'Tailscale-User-Login': angabe } });
		expect(antwort.status()).toBe(status);
	}
});

for (const [fall, liste] of [
	['Fehlt die Liste', undefined],
	['Ist die Liste leer', ' , ']
] as const) {
	test(`${fall}, kommt niemand hinein`, async ({ anwendung, request }) => {
		await anwendung.stoppe();
		await anwendung.starte({ DASHBOARD_KONTEN: liste });
		expect((await request.get('/')).status()).toBe(403);
		expect((await request.get('/__data.json')).status()).toBe(403);
	});
}
