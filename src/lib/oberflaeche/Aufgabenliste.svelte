<script lang="ts" generics="A extends { id: number; titel: string }">
	interface Props {
		titel: string;
		aufgaben: A[];
		/** Zweite Zeile unter dem Titel der Aufgabe */
		zusatz?: (aufgabe: A) => string;
		/** Text, wenn es keine Aufgaben gibt */
		leer: string;
	}

	let { titel, aufgaben, zusatz, leer }: Props = $props();
	const kennung = $props.id();
</script>

<section aria-labelledby={kennung}>
	<h2 id={kennung}>{titel}</h2>
	{#if aufgaben.length}
		<ul>
			{#each aufgaben as aufgabe (aufgabe.id)}
				<li>
					<strong>{aufgabe.titel}</strong>
					{#if zusatz}<small>{zusatz(aufgabe)}</small>{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="leer">{leer}</p>
	{/if}
</section>

<style>
	ul {
		list-style: none;
	}

	li {
		min-height: 52px;
		padding: 14px 0;
		border-bottom: 1px solid var(--line);
		overflow-wrap: anywhere;
	}

	li:last-child {
		border: 0;
	}

	strong {
		display: block;
		font-weight: 600;
	}

	small {
		display: block;
		font-size: 14px;
		color: var(--soft);
	}
</style>
