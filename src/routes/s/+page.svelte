<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';

	let message = $state('Reading the card…');
	let failed = $state(false);

	onMount(async () => {
		const text = location.hash.slice(1);
		if (!text) {
			failed = true;
			message = 'This link has no card on it. Scan the QR code on a Padcall flight card.';
			return;
		}
		try {
			const res = await fetch('/api/cards/import', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ text })
			});
			const body = await res.json();
			if (!res.ok) throw new Error(body.message ?? 'The card could not be read.');
			await goto(body.next, { replace: true });
		} catch (e) {
			failed = true;
			message = e instanceof Error ? e.message : 'The card could not be read.';
		}
	});
</script>

<div class="panel" style="max-width: 560px; margin: 40px auto">
	<h1>{failed ? 'Card not imported' : 'Importing card'}</h1>
	<p class:notice={failed} class:fail={failed} role="status">{message}</p>
	{#if failed}<a class="btn" href="/rso">Go to the RSO table</a>{/if}
</div>
