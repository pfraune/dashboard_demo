<script lang="ts">
	import '@fontsource-variable/figtree';
	import '../app.css';
	import { page } from '$app/state';
	import Eingabezeile from '#lib/oberflaeche/Eingabezeile.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const reiter = [
		{ pfad: '/', name: 'Heute', eingabezeile: true },
		{ pfad: '/aufgaben', name: 'Aufgaben', eingabezeile: true },
		{ pfad: '/haushalt', name: 'Haushalt', eingabezeile: false }
	] as const;
	const aktiv = $derived(reiter.find(({ pfad }) => pfad === page.url.pathname));
</script>

<div class="rahmen">
	<!-- Jeder Reiter beginnt oben. -->
	{#key page.url.pathname}
		<main>{@render children()}</main>
	{/key}
	<!-- Immer eingebunden, damit Text und Meldungen den Wechsel zu Haushalt überstehen. -->
	<Eingabezeile sichtbar={aktiv?.eingabezeile ?? false} />
	<nav aria-label="Bereiche">
		{#each reiter as { pfad, name } (pfad)}
			<a href={pfad} aria-current={aktiv?.pfad === pfad ? 'page' : undefined}>{name}</a>
		{/each}
	</nav>
</div>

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

	a:focus-visible {
		outline-offset: -3px;
	}

	a[aria-current='page'] {
		color: var(--link);
		border-color: var(--link);
	}
</style>
