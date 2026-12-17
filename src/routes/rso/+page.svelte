<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import CardRow from '#lib/components/CardRow.svelte';
	import QrScanner from '#lib/components/QrScanner.svelte';
	import { formatCode } from '#lib/cardcode.ts';

	let { data } = $props();
	let busy = $state(false);
	let error = $state('');

	const waited = (iso: string) => {
		const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
		return min < 1 ? 'just now' : `${min} min`;
	};

	async function scanned(text: string) {
		busy = true;
		error = '';
		try {
			const res = await fetch('/api/cards/import', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ text })
			});
			const body = await res.json();
			if (!res.ok) throw new Error(body.message);
			await goto(body.next);
		} catch (e) {
			error = e instanceof Error ? e.message : 'That card could not be read.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="stack" style="--gap: 24px">
	<header>
		<h1>RSO table</h1>
		<p class="muted">Scan the card’s QR code, inspect the rocket, and sign it off.</p>
	</header>

	{#if page.url.searchParams.get('done')}
		{@const id = page.url.searchParams.get('done') ?? ''}
		<div class="notice {page.url.searchParams.get('result') === 'rejected' ? 'warn' : 'ok'}" role="status">
			Card <strong class="mono">{formatCode(id)}</strong>
			{page.url.searchParams.get('result') === 'rejected'
				? 'sent back to the flyer.'
				: 'passed. Send the flyer to the LCO table.'}
		</div>
	{/if}

	{#if !data.launch}
		<div class="notice warn">No launch is open. Open one in <a href="/settings">Settings</a>.</div>
	{/if}

	<div class="grid two" style="--gap: 24px">
		<section class="panel">
			<h2 class="section-title">Check in a card</h2>
			<QrScanner onresult={scanned} {busy} />
			{#if error}<p class="notice fail" role="alert">{error}</p>{/if}
		</section>

		<section class="stack" style="--gap: 10px">
			<h2 class="section-title">Waiting for inspection ({data.waiting.length})</h2>
			{#each data.waiting as card (card.id)}
				<CardRow {card} href="/rso/{card.id}" note="waiting {waited(card.createdAt)}" />
			{:else}
				<p class="muted">No cards waiting. Cards filled in at the prep table show up here.</p>
			{/each}
		</section>
	</div>

	{#if data.rejected.length}
		<section class="stack" style="--gap: 10px">
			<h2 class="section-title">Sent back ({data.rejected.length})</h2>
			{#each data.rejected as card (card.id)}
				<CardRow {card} href="/rso/{card.id}" note={card.rsoReason ?? ''} />
			{/each}
		</section>
	{/if}

	{#if data.passed.length}
		<section class="stack" style="--gap: 10px">
			<h2 class="section-title">Recently passed</h2>
			{#each data.passed as card (card.id)}
				<CardRow {card} href="/cards/{card.id}" showStatus />
			{/each}
		</section>
	{/if}
</div>
