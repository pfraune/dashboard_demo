<script lang="ts">
	import { enhance } from '$app/forms';
	import { speicherung } from './speicherung.svelte.ts';

	const stand = speicherung();
</script>

<div class="anker">
	<div class="meldungen" role="status">
		{#each stand.fehler as text (text)}
			<div class="meldung"><p>{text}</p></div>
		{/each}
		{#if stand.hinweis}
			{const { text, rueckgaengig } = $derived(stand.hinweis)}
			<div class="meldung">
				<p>{text}</p>
				{#if rueckgaengig !== undefined}
					<!-- Mit Pfad, weil die Meldung über allen Reitern steht. -->
					<form
						method="post"
						action="{rueckgaengig.art === 'aufgabe' ? '/aufgaben' : '/haushalt'}?/oeffnen"
						{@attach enhance((formular) => stand.hake(formular, rueckgaengig, false))}
					>
						<input type="hidden" name="id" value={rueckgaengig.id} />
						<button>Rückgängig</button>
					</form>
				{/if}
			</div>
		{/if}
	</div>
</div>

<style>
	.anker {
		position: relative;
	}

	.meldungen {
		position: absolute;
		inset: auto 16px 12px;
		display: grid;
		gap: 8px;
		pointer-events: none;
	}

	.meldung {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		min-height: 48px;
		padding: 2px 4px 2px 16px;
		border-radius: 14px;
		background: var(--ink);
		color: var(--bg);
	}

	p {
		padding: 10px 0;
	}

	button {
		min-height: 44px;
		padding: 0 12px;
		border: 0;
		border-radius: 12px;
		background: none;
		font-weight: 700;
		pointer-events: auto;
	}

	button:focus-visible {
		outline-color: currentColor;
		outline-offset: -3px;
	}
</style>
