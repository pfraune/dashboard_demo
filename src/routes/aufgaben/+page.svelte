<script lang="ts">
	import Aufgabenliste from '#lib/oberflaeche/Aufgabenliste.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const heute = $derived(data.heute);
</script>

<svelte:head><title>Aufgaben</title></svelte:head>

<h1>Aufgaben</h1>
<Aufgabenliste
	titel="Mit Datum"
	aufgaben={data.mitDatum}
	{heute}
	datumZeigen
	leer="Keine Aufgaben mit Datum."
/>
<Aufgabenliste
	titel="Ohne Datum"
	aufgaben={data.ohneDatum}
	{heute}
	leer="Keine Aufgaben ohne Datum."
/>
<Aufgabenliste titel="Erledigt" aufgaben={data.erledigt} {heute} />
