<script lang="ts">
	import Eintragsliste from '#lib/oberflaeche/Eintragsliste.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const heute = $derived(data.heute);
</script>

<svelte:head><title>Haushalt</title></svelte:head>

<h1>Haushalt</h1>
{#if data.jetztDran.length || data.spaeter.length}
	<Eintragsliste
		titel="Jetzt dran"
		eintraege={data.jetztDran}
		{heute}
		einzelheiten
		leer="Nichts fällig."
	/>
	<Eintragsliste
		titel="Später"
		eintraege={data.spaeter}
		{heute}
		einzelheiten
		leer="Keine späteren Hausarbeiten."
	/>
{:else}
	<h2>Noch keine Hausarbeiten</h2>
	<p class="leer">Hier steht deine Haushaltsliste, sobald es Hausarbeiten gibt.</p>
{/if}
