import { test as basis } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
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
		await writeFile(join(this.ordner, 'uhr.txt'), zeitpunkt);
	}

	async starte() {
		const prozess = spawn(process.execPath, ['build/index.js'], {
			env: {
				...process.env,
				HOST: '127.0.0.1',
				PORT: String(this.port),
				ORIGIN: this.adresse,
				// Absichtlich nicht Berlin: Die Anwendung darf sich nicht auf die Zeitzone des Rechners verlassen.
				TZ: 'America/Los_Angeles',
				DASHBOARD_DATENBANK: join(this.ordner, 'daten', 'dashboard.db'),
				DASHBOARD_UHR_DATEI: join(this.ordner, 'uhr.txt')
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
	baseURL: async ({ anwendung }, use) => use(anwendung.adresse)
});

export { expect } from '@playwright/test';
