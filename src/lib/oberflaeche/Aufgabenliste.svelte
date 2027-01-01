<script lang="ts">
	import { enhance } from '$app/forms';
	import { istUeberfaellig, type Aufgabe } from '#lib/regeln/aufgaben.ts';
	import type { Tag } from '#lib/regeln/datum.ts';
	import { formularOeffner } from './Aufgabenformular.svelte';
	import { datumAus, ueberfaelligSeit } from './datumstext.ts';
	import { speicherung } from './speicherung.svelte.ts';

	interface Props {
		titel: string;
		aufgaben: Aufgabe[];
		heute: Tag;
		/** Zeigt das Datum auch bei Aufgaben, die nicht überfällig sind */
		datumZeigen?: boolean;
		/** Text, wenn es keine Aufgaben gibt. Ohne Text entfällt dann der ganze Abschnitt. */
		leer?: string;
	}

	let { titel, aufgaben: geladen, heute, datumZeigen = false, leer }: Props = $props();
	const kennung = $props.id();
	const stand = speicherung();
	const oeffneFormular = formularOeffner();
	const aufgaben = $derived(stand.mitAenderungen(geladen));
</script>

{#if aufgaben.length || leer}
	<section aria-labelledby={kennung}>
		<h2 id={kennung}>{titel}</h2>
		{#if aufgaben.length}
			<ul>
				{#each aufgaben as aufgabe (aufgabe.id)}
					{const erledigt = $derived(stand.istErledigt(aufgabe.id, aufgabe.erledigtAm !== null))}
					{const ueberfaellig = $derived(!erledigt && istUeberfaellig(aufgabe, heute))}
					<li class={{ erledigt, ueberfaellig }}>
						<form
							method="post"
							action={erledigt ? '?/oeffnen' : '?/abhaken'}
							{@attach enhance((formular) => stand.hake(formular, aufgabe.id, !erledigt))}
						>
							<input type="hidden" name="id" value={aufgabe.id} />
							<button
								class="kaestchen"
								role="checkbox"
								aria-checked={erledigt}
								aria-label={aufgabe.titel}
							>
								<i></i>
							</button>
						</form>
						<button class="text" aria-haspopup="dialog" onclick={() => oeffneFormular(aufgabe)}>
							<strong>{aufgabe.titel}</strong>
							{#if ueberfaellig && aufgabe.faelligAm}
								<small>
									<b aria-hidden="true">!</b>
									{ueberfaelligSeit(aufgabe.faelligAm, heute)}
								</small>
							{:else if datumZeigen && aufgabe.faelligAm}
								<small>{datumAus(aufgabe.faelligAm, heute)}</small>
							{/if}
							{#if aufgabe.notiz && !erledigt}
								<small class="notiz">{aufgabe.notiz}</small>
							{/if}
						</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="leer">{leer}</p>
		{/if}
	</section>
{/if}

<style>
	ul {
		list-style: none;
	}

	li {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding: 4px 0;
		border-bottom: 1px solid var(--line);
	}

	li:last-child {
		border: 0;
	}

	button {
		border: 0;
		background: none;
	}

	.kaestchen {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		margin-inline-start: -9px;
		padding: 0;
	}

	/* Aufgaben haben runde Kästchen. */
	i {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border: 2px solid var(--soft);
		border-radius: 50%;
	}

	.erledigt i {
		background: var(--main);
		border-color: var(--link);
	}

	.erledigt i::after {
		content: '';
		width: 6px;
		height: 12px;
		border: solid #fff;
		border-width: 0 3px 3px 0;
		transform: translateY(-2px) rotate(45deg);
	}

	.text {
		flex: 1;
		padding: 10px 0;
		overflow-wrap: anywhere;
		text-align: start;
	}

	strong {
		display: block;
		font-weight: 600;
	}

	.erledigt strong {
		color: var(--soft);
		font-weight: 500;
		text-decoration: line-through;
	}

	small {
		display: block;
		font-size: 14px;
		color: var(--soft);
	}

	.ueberfaellig i {
		border-color: var(--bad);
	}

	.ueberfaellig small:not(.notiz) {
		color: var(--bad);
		font-weight: 600;
	}

	b {
		display: inline-grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: var(--bad);
		color: var(--bg);
		font-size: 13px;
		font-weight: 800;
	}
</style>
