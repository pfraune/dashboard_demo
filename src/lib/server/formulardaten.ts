/** Liest Textfelder eines abgeschickten Formulars ohne Leerzeichen am Rand, fehlende als leeren Text. */
export async function textfelder(request: Request): Promise<(name: string) => string> {
	const daten = await request.formData();
	return (name) => String(daten.get(name) ?? '').trim();
}
