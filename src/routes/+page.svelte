<script lang="ts">
	import Aufgabenliste from '#lib/oberflaeche/Aufgabenliste.svelte';
	import { tagUndMonat } from '#lib/oberflaeche/datumstext.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const heute = $derived(data.heute);
</script>

<svelte:head><title>Heute</title></svelte:head>

<h1>Heute, {tagUndMonat(heute)}</h1>
<Aufgabenliste
	titel="Zu erledigen"
	aufgaben={data.zuErledigen}
	{heute}
	leer="Nichts zu erledigen."
/>
<Aufgabenliste titel="Erledigt" aufgaben={data.erledigt} {heute} />
<Aufgabenliste titel="Morgen" aufgaben={data.morgen} {heute} leer="Nichts für morgen." />
