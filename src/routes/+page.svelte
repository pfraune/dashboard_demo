<script lang="ts">
	import Eintragsliste from '#lib/oberflaeche/Eintragsliste.svelte';
	import { tagUndMonat } from '#lib/oberflaeche/datumstext.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const heute = $derived(data.heute);
</script>

<svelte:head><title>Heute</title></svelte:head>

<h1>Heute, {tagUndMonat(heute)}</h1>
<Eintragsliste
	titel="Zu erledigen"
	eintraege={data.zuErledigen}
	{heute}
	leer="Nichts zu erledigen."
/>
<Eintragsliste titel="Erledigt" eintraege={data.erledigt} {heute} />
<Eintragsliste titel="Morgen" eintraege={data.morgen} {heute} leer="Nichts für morgen." />
