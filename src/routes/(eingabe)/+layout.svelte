<script lang="ts">
	import { page } from '$app/state';
	import Eingabezeile from '#lib/oberflaeche/Eingabezeile.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<!-- Jeder Reiter beginnt oben, die Eingabezeile behält beim Wechsel ihren Text. -->
{#key page.url.pathname}
	<main>{@render children()}</main>
{/key}
<Eingabezeile />
