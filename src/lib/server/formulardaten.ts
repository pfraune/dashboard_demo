/** Liest Textfelder eines abgeschickten Formulars ohne Leerzeichen am Rand, fehlende als leeren Text. */
export async function textfelder(request: Request): Promise<(name: string) => string> {
	const daten = await request.formData();
	return (name) => String(daten.get(name) ?? '').trim();
}

/** Der Eintrag, um den es geht, wenn das Formular sonst nichts enthält. */
export const kennung = async (request: Request): Promise<number> =>
	Number((await textfelder(request))('id'));
