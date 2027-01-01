<script lang="ts">
	import Aufgabenliste from '#lib/oberflaeche/Aufgabenliste.svelte';
	import { datumAus } from '#lib/oberflaeche/datumstext.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Aufgaben</title></svelte:head>

<h1>Aufgaben</h1>
<Aufgabenliste
	titel="Mit Datum"
	aufgaben={data.mitDatum}
	zusatz={(aufgabe) => datumAus(aufgabe.faelligAm, data.heute)}
	leer="Keine Aufgaben mit Datum."
/>
<Aufgabenliste titel="Ohne Datum" aufgaben={data.ohneDatum} leer="Keine Aufgaben ohne Datum." />
