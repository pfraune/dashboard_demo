<script lang="ts">
	import '@fontsource-variable/figtree';
	import '../app.css';
	import { goto, preloadData } from '$app/navigation';
	import { page } from '$app/state';
	import Aufgabenformular from '#lib/oberflaeche/Aufgabenformular.svelte';
	import Eingabezeile from '#lib/oberflaeche/Eingabezeile.svelte';
	import { setzeFormularOeffner, type Formularinhalt } from '#lib/oberflaeche/formular.ts';
	import Hausarbeitsformular from '#lib/oberflaeche/Hausarbeitsformular.svelte';
	import Meldungen from '#lib/oberflaeche/Meldungen.svelte';
	import NeueHausarbeit from '#lib/oberflaeche/NeueHausarbeit.svelte';
	import { setzeSpeicherung, Speicherung } from '#lib/oberflaeche/speicherung.svelte.ts';
	import { tagInBerlin } from '#lib/regeln/datum.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const stand = setzeSpeicherung(new Speicherung(page.form?.meldung));

	let geoeffnet = $state.raw<Formularinhalt>();
	setzeFormularOeffner((inhalt) => (geoeffnet = inhalt));
	const schliesse = () => (geoeffnet = undefined);

	const nachVorn = () => {
		if (document.visibilityState === 'visible') stand.aktualisiere();
	};

	// Bleibt das Dashboard über Mitternacht offen, soll dort nicht der gestrige Tag stehen.
	$effect(() => {
		const uhr = setInterval(() => {
			if (tagInBerlin(new Date()) !== data.heute) nachVorn();
		}, 60_000);
		return () => clearInterval(uhr);
	});

	const reiter = [
		{ pfad: '/', name: 'Heute', eingabezeile: true, zahl: () => 0 },
		{
			pfad: '/aufgaben',
			name: 'Aufgaben',
			eingabezeile: true,
			zahl: () => data.ueberfaellig.aufgaben
		},
		{
			pfad: '/haushalt',
			name: 'Haushalt',
			eingabezeile: false,
			zahl: () => data.ueberfaellig.haushalt
		}
	] as const;
	const aktiv = $derived(reiter.find(({ pfad }) => pfad === page.url.pathname));

	let ziel: string;
	let laedt = false;

	/**
	 * Lädt den Reiter, bevor er wechselt. Ein gewöhnlicher Link ruft ohne Verbindung die ganze Seite neu auf,
	 * Meldungen und begonnene Eingaben wären dann weg.
	 */
	async function wechsle(ereignis: MouseEvent, pfad: string) {
		if (ereignis.metaKey || ereignis.ctrlKey || ereignis.shiftKey) return;
		ereignis.preventDefault();
		ziel = pfad;
		// Nacheinander, weil SvelteKit nur das zuletzt begonnene Laden ohne Neuaufruf scheitern lässt.
		if (laedt) return;
		laedt = true;
		let geladen: string;
		let ergebnis;
		do {
			geladen = ziel;
			ergebnis = await preloadData(geladen);
		} while (geladen !== ziel);
		laedt = false;

		if (ergebnis.type === 'error') {
			stand.zeigeHinweis({ text: 'Nicht geladen, erneut versuchen' });
		} else {
			await goto(geladen);
		}
	}
</script>

<svelte:document onvisibilitychange={nachVorn} />
<!-- Safari holt eine verlassene Seite manchmal unverändert aus dem Speicher zurück. -->
<svelte:window onpageshow={({ persisted }) => persisted && nachVorn()} />

<div class="rahmen">
	<!-- Jeder Reiter beginnt oben. -->
	{#key page.url.pathname}
		<main>{@render children()}</main>
	{/key}
	<!-- Immer eingebunden, damit Text und Meldungen den Wechsel zu Haushalt überstehen. -->
	<Meldungen />
	<Eingabezeile sichtbar={aktiv?.eingabezeile ?? false} />
	{#if aktiv?.pfad === '/haushalt'}
		<NeueHausarbeit />
	{/if}
	<nav aria-label="Bereiche">
		{#each reiter as { pfad, name, zahl } (pfad)}
			<a
				href={pfad}
				aria-current={aktiv?.pfad === pfad ? 'page' : undefined}
				onclick={(ereignis) => wechsle(ereignis, pfad)}
			>
				<span>
					{name}
					{#if zahl()}
						<span class="zahl">{zahl()}<span class="vorgelesen"> überfällig</span></span>
					{/if}
				</span>
			</a>
		{/each}
	</nav>
</div>
{#if geoeffnet === 'neueHausarbeit'}
	<Hausarbeitsformular heute={data.heute} geschlossen={schliesse} />
{:else if geoeffnet?.art === 'hausarbeit'}
	<Hausarbeitsformular hausarbeit={geoeffnet} heute={data.heute} geschlossen={schliesse} />
{:else if geoeffnet}
	<Aufgabenformular aufgabe={geoeffnet} heute={data.heute} geschlossen={schliesse} />
{/if}

<style>
	.rahmen {
		height: 100dvh;
		max-width: 480px;
		margin: 0 auto;
		padding-top: env(safe-area-inset-top, 0px);
		display: flex;
		flex-direction: column;
	}

	nav {
		display: flex;
		background: var(--card);
		border-top: 1px solid var(--line);
		padding-bottom: env(safe-area-inset-bottom, 0px);
	}

	a {
		flex: 1;
		height: 58px;
		display: grid;
		place-items: center;
		border-top: 3px solid transparent;
		color: var(--soft);
		font-weight: 600;
		text-decoration: none;
	}

	.zahl {
		position: relative;
		margin-inline-start: 4px;
		padding: 1px 7px;
		border-radius: 9px;
		background: var(--bad);
		color: var(--bg);
		font-size: 13px;
	}

	/* Unsichtbar, nur für Vorleseprogramme */
	.vorgelesen {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: pre;
	}

	a:focus-visible {
		outline-offset: -3px;
	}

	a[aria-current='page'] {
		color: var(--link);
		border-color: var(--link);
	}
</style>
