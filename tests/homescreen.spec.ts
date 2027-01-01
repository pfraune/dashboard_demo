import { expect, test } from './anwendung';

test('Vom Homescreen öffnet sich das Dashboard mit eigenem Symbol und ohne Browserleiste', async ({
	page
}) => {
	await page.goto('/');
	const verweis = (rel: string) =>
		page.locator(`link[rel="${rel}"]`).evaluate((link: HTMLLinkElement) => link.href);

	const antwort = await page.request.get(await verweis('manifest'));
	expect(antwort.headers()['content-type']).toContain('application/manifest+json');
	const manifest = await antwort.json();
	expect(manifest).toMatchObject({ name: 'Dashboard', start_url: '/', display: 'standalone' });

	const symbole: { src: string; sizes: string }[] = [
		// Das iPhone nimmt dieses Symbol, nicht die aus dem Manifest.
		{ src: await verweis('apple-touch-icon'), sizes: '180x180' },
		...manifest.icons
	];
	expect(symbole.map(({ sizes }) => sizes)).toEqual(['180x180', '192x192', '512x512']);
	for (const { src, sizes } of symbole) {
		const groesse = await page.evaluate(async (adresse) => {
			const bild = new Image();
			bild.src = adresse;
			await bild.decode();
			return `${bild.naturalWidth}x${bild.naturalHeight}`;
		}, src);
		expect(groesse).toBe(sizes);
	}
});
