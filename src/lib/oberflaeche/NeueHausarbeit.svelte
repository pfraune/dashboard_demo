<script lang="ts">
	import { formularOeffner } from './formular.ts';

	const oeffneFormular = formularOeffner();
</script>

<div>
	<button aria-haspopup="dialog" onclick={() => oeffneFormular('neueHausarbeit')}>
		Neue Hausarbeit
	</button>
</div>

<style>
	div {
		padding: 10px 16px;
		background: var(--card);
		border-top: 1px solid var(--line);
	}

	button {
		width: 100%;
		height: 48px;
		border: 0;
		border-radius: 12px;
		background: var(--main);
		color: #fff;
		font-weight: 700;
	}
</style>
