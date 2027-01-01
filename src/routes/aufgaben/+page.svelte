<script lang="ts">
	import Eintragsliste from '#lib/oberflaeche/Eintragsliste.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const heute = $derived(data.heute);
</script>

<svelte:head><title>Aufgaben</title></svelte:head>

<h1>Aufgaben</h1>
<Eintragsliste
	titel="Mit Datum"
	eintraege={data.mitDatum}
	{heute}
	einzelheiten
	leer="Keine Aufgaben mit Datum."
/>
<Eintragsliste
	titel="Ohne Datum"
	eintraege={data.ohneDatum}
	{heute}
	leer="Keine Aufgaben ohne Datum."
/>
<Eintragsliste titel="Erledigt" eintraege={data.erledigt} {heute} />
