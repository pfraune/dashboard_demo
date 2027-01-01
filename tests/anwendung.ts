import { test as basis, type Page, type Request } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function freierPort(): Promise<number> {
	const server = createServer().listen(0, '127.0.0.1');
	await once(server, 'listening');
	const { port } = server.address() as AddressInfo;
	server.close();
	await once(server, 'close');
	return port;
}

/** Das Konto, mit dem die Tests zugreifen. Im Betrieb nennt Tailscale Serve es in derselben Kopfzeile. */
export const konto = 'ich@example.com';
export const alsKonto = (name: string) => ({ 'Tailscale-User-Login': name });

/** Die gebaute Anwendung mit eigener Datenbank und stellbarer Uhr. */
export class Anwendung {
	#prozess?: ChildProcess;

	constructor(
		readonly adresse: string,
		private readonly port: number,
		private readonly ordner: string
	) {}

	/** Stellt die Uhr der laufenden Anwendung auf einen Zeitpunkt, z. B. `2027-01-01T12:00:00+01:00`. */
	async stelleUhr(zeitpunkt: string) {
		const datei = join(this.ordner, 'uhr.txt');
		// Erst daneben schreiben: `writeFile` leert die Datei kurz, und die Anwendung könnte sie gerade dann lesen.
		await writeFile(`${datei}.neu`, zeitpunkt);
		const ende = Date.now() + 2_000;
		while (true) {
			try {
				return await rename(`${datei}.neu`, datei);
			} catch (fehler) {
				// Windows lehnt das Umbenennen ab, solange die Anwendung die Datei liest.
				if ((fehler as NodeJS.ErrnoException).code !== 'EPERM' || Date.now() > ende) throw fehler;
				await new Promise((weiter) => setTimeout(weiter, 5));
			}
		}
	}

	async starte(umgebung: NodeJS.ProcessEnv = {}) {
		const prozess = spawn(process.execPath, ['build/index.js'], {
			env: {
				...process.env,
				HOST: '127.0.0.1',
				PORT: String(this.port),
				ORIGIN: this.adresse,
				// Absichtlich nicht Berlin: Die Anwendung darf sich nicht auf die Zeitzone des Rechners verlassen.
				TZ: 'America/Los_Angeles',
				DASHBOARD_DATENBANK: join(this.ordner, 'daten', 'dashboard.db'),
				DASHBOARD_UHR_DATEI: join(this.ordner, 'uhr.txt'),
				DASHBOARD_KONTEN: konto,
				...umgebung
			},
			stdio: ['ignore', 'ignore', 'pipe']
		});
		this.#prozess = prozess;
		let fehler = '';
		prozess.stderr.on('data', (text) => (fehler += text));

		const ende = Date.now() + 15_000;
		while (Date.now() < ende) {
			if (prozess.exitCode !== null) break;
			try {
				await fetch(this.adresse);
				return;
			} catch {
				await new Promise((weiter) => setTimeout(weiter, 50));
			}
		}
		throw new Error(`Die Anwendung ist nicht gestartet.\n${fehler}`);
	}

	async stoppe() {
		const prozess = this.#prozess;
		if (!prozess || prozess.exitCode !== null || prozess.signalCode !== null) return;
		const beendet = once(prozess, 'exit');
		prozess.kill('SIGKILL');
		await beendet;
	}
}

const nachladen = new WeakMap<Page, () => Promise<void>>();

/** Wartet, bis die Seite nach dem letzten Speichern den neuen Stand geladen hat. */
export const nachgeladen = (page: Page) => nachladen.get(page)?.();

/**
 * Nach jedem Speichern lädt die Seite im Hintergrund den neuen Stand: erst ein `HEAD`, dann `__data.json`.
 * Unterbricht ein Seitenaufruf das, ruft SvelteKit die alte Seite neu auf und bricht so wiederum den Seitenaufruf ab.
 * Deshalb warten `goto` und `reload` hier, bis das Nachladen fertig ist.
 */
function wartetAufNachladen(page: Page) {
	let erwartet: 'HEAD' | 'Daten' | undefined;
	let daten: Request | undefined;
	const art = (anfrage: Request) => {
		if (anfrage.isNavigationRequest()) return;
		if (anfrage.method() === 'POST') return 'Aktion';
		if (anfrage.method() === 'HEAD') return 'HEAD';
		if (new URL(anfrage.url()).pathname.endsWith('__data.json')) return 'Daten';
	};
	page.on('request', (anfrage) => {
		if (art(anfrage) === 'HEAD') erwartet = 'HEAD';
		// Ein Abruf von vor dem `HEAD`, etwa von einem Reiterwechsel, bringt vielleicht noch den alten Stand.
		if (art(anfrage) === 'Daten' && erwartet === 'Daten') daten = anfrage;
	});
	page.on('response', (antwort) => {
		// Auch nach einer Ablehnung lädt die Seite nach, nur nicht nach einem Fehler der Anwendung.
		if (art(antwort.request()) === 'Aktion' && antwort.status() < 500) erwartet = 'HEAD';
		if (art(antwort.request()) === 'HEAD') erwartet = 'Daten';
	});
	page.on('requestfinished', (anfrage) => {
		if (anfrage === daten && erwartet === 'Daten') erwartet = undefined;
	});
	page.on('requestfailed', (anfrage) => {
		if (art(anfrage) === 'HEAD' || anfrage === daten) erwartet = undefined;
	});

	nachladen.set(page, async () => {
		const ende = Date.now() + 5_000;
		while (erwartet) {
			if (Date.now() > ende) throw new Error(`Das Nachladen ist nicht fertig geworden: ${erwartet} fehlt`);
			await new Promise((weiter) => setTimeout(weiter, 5));
		}
	});
	const { goto, reload } = page;
	page.goto = async (...angaben) => {
		await nachgeladen(page);
		return goto.apply(page, angaben);
	};
	page.reload = async (...angaben) => {
		await nachgeladen(page);
		return reload.apply(page, angaben);
	};
}

export const test = basis.extend<{ anwendung: Anwendung }>({
	anwendung: [
		async ({}, use) => {
			const ordner = await mkdtemp(join(tmpdir(), 'dashboard-test-'));
			const port = await freierPort();
			const anwendung = new Anwendung(`http://127.0.0.1:${port}`, port, ordner);
			await anwendung.stelleUhr('2027-01-01T12:00:00+01:00');
			try {
				await anwendung.starte();
				await use(anwendung);
			} finally {
				await anwendung.stoppe();
				await rm(ordner, { recursive: true, force: true, maxRetries: 5 });
			}
		},
		{ auto: true }
	],
	baseURL: async ({ anwendung }, use) => use(anwendung.adresse),
	extraHTTPHeaders: alsKonto(konto),
	page: async ({ page }, use) => {
		wartetAufNachladen(page);
		await use(page);
	}
});

export { expect } from '@playwright/test';
