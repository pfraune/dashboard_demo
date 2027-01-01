<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Tag } from '#lib/regeln/datum.ts';
	import type { Eintrag } from '#lib/regeln/eintrag.ts';
	import { istUeberfaellig } from '#lib/regeln/faelligkeit.ts';
	import { istErledigt } from '#lib/regeln/haken.ts';
	import { datumAus, rhythmustext, ueberfaelligSeit } from './datumstext.ts';
	import { formularOeffner } from './formular.ts';
	import { speicherung } from './speicherung.svelte.ts';

	interface Props {
		titel: string;
		eintraege: Eintrag[];
		heute: Tag;
		/** Zeigt auch, wann nicht Überfälliges fällig ist, und den Rhythmus. Sonst steht bei Hausarbeiten „Haushalt“. */
		einzelheiten?: boolean;
		/** Text, wenn es keine Einträge gibt. Ohne Text entfällt dann der ganze Abschnitt. */
		leer?: string;
	}

	let { titel, eintraege: geladen, heute, einzelheiten = false, leer }: Props = $props();
	const kennung = $props.id();
	const stand = speicherung();
	const oeffneFormular = formularOeffner();
	const eintraege = $derived(stand.mitAenderungen(geladen, heute));

	function oeffne(eintrag: Eintrag) {
		// Der Haken ändert auch die Fälligkeit. Scheitert er noch, stünde im Formular ein falscher Stand.
		if (eintrag.art === 'hausarbeit' && stand.kaestchenWirdGespeichert(eintrag)) return;
		oeffneFormular(eintrag);
	}

	/** z. B. „überfällig seit gestern“ , „fällig Sa., 9. Jan. · jeden Samstag“ oder „wieder morgen“ */
	function zeitangabe(eintrag: Eintrag, erledigt: boolean, ueberfaellig: boolean): string {
		const teile: string[] = [];
		const istHausarbeit = eintrag.art === 'hausarbeit';
		if (istHausarbeit && erledigt) {
			teile.push(`wieder ${datumAus(eintrag.faelligAm, heute)}`);
		} else if (eintrag.faelligAm && ueberfaellig) {
			teile.push(ueberfaelligSeit(eintrag.faelligAm, heute));
		} else if (eintrag.faelligAm && einzelheiten) {
			teile.push((istHausarbeit ? 'fällig ' : '') + datumAus(eintrag.faelligAm, heute));
		}
		if (istHausarbeit && einzelheiten) teile.push(rhythmustext(eintrag.rhythmus));
		return teile.join(' · ');
	}
</script>

{#if eintraege.length || leer}
	<section aria-labelledby={kennung}>
		<h2 id={kennung}>{titel}</h2>
		{#if eintraege.length}
			<ul>
				{#each eintraege as eintrag (`${eintrag.art}-${eintrag.id}`)}
					{const erledigt = $derived(istErledigt(eintrag, heute))}
					{const ueberfaellig = $derived(!erledigt && istUeberfaellig(eintrag.faelligAm, heute))}
					{const zeit = $derived(zeitangabe(eintrag, erledigt, ueberfaellig))}
					<li class={[eintrag.art, { erledigt, ueberfaellig }]}>
						<!-- Hausarbeiten lassen sich erst ab ihrem Fälligkeitstag abhaken. -->
						{#if eintrag.art === 'aufgabe' || erledigt || eintrag.faelligAm <= heute}
							<form
								method="post"
								action="{eintrag.art === 'aufgabe' ? '' : '/haushalt'}?/{erledigt
									? 'oeffnen'
									: 'abhaken'}"
								{@attach enhance((formular) => stand.hake(formular, eintrag, !erledigt))}
							>
								<input type="hidden" name="id" value={eintrag.id} />
								<button
									class="kaestchen"
									role="checkbox"
									aria-checked={erledigt}
									aria-label={eintrag.titel}
								>
									<i></i>
								</button>
							</form>
						{:else}
							<!-- Platz wie für ein Kästchen, damit alle Titel untereinander stehen -->
							<span class="kaestchen"></span>
						{/if}
						<button class="text" aria-haspopup="dialog" onclick={() => oeffne(eintrag)}>
							<strong>{eintrag.titel}</strong>
							{#if zeit}
								<small>
									{#if ueberfaellig}<b aria-hidden="true">!</b>{/if}
									{zeit}
								</small>
							{/if}
							{#if eintrag.notiz && !erledigt}
								<small class="notiz">{eintrag.notiz}</small>
							{/if}
						</button>
						{#if eintrag.art === 'hausarbeit' && !einzelheiten}
							<span class="schild">Haushalt</span>
						{/if}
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

	/* Aufgaben haben runde Kästchen, Hausarbeiten eckige. */
	i {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		border: 2px solid var(--soft);
		border-radius: 50%;
	}

	.hausarbeit i {
		border-radius: 8px;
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

	.schild {
		flex: none;
		margin-top: 12px;
		padding: 1px 7px;
		border-radius: 6px;
		background: var(--haushalt);
		color: var(--haushalt-ink);
		font-size: 13px;
		font-weight: 600;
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
