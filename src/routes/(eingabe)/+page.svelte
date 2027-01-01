<script lang="ts">
	import Aufgabenliste from '#lib/oberflaeche/Aufgabenliste.svelte';
	import { tagUndMonat } from '#lib/oberflaeche/datumstext.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Heute</title></svelte:head>

<h1>Heute, {tagUndMonat(data.heute)}</h1>
<Aufgabenliste titel="Zu erledigen" aufgaben={data.zuErledigen} leer="Nichts zu erledigen." />
<Aufgabenliste titel="Morgen" aufgaben={data.morgen} leer="Nichts für morgen." />
