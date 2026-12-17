<script lang="ts">
	import CardRow from '#lib/components/CardRow.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { STATUS_LABELS, type CardStatus } from '#lib/types.ts';

	let { data } = $props();
	let q = $state('');
	let status = $state<CardStatus | 'all'>('all');

	const filtered = $derived(
		data.cards
			.filter((c) => status === 'all' || c.status === status)
			.filter((c) => {
				const needle = q.trim().toLowerCase().replace(/-/g, '');
				if (!needle) return true;
				return [c.id, c.flyerName, c.rocketName, c.kit, c.padLabel ?? '', ...c.motors.map((m) => m.designation)]
					.join(' ')
					.toLowerCase()
					.includes(needle);
			})
			.toReversed()
	);
	const count = (s: CardStatus) => data.cards.filter((c) => c.status === s).length;
</script>

<div class="stack" style="--gap: 20px">
	<header class="row spread">
		<h1>Cards</h1>
		<a class="btn primary" href="/cards/new"><Icon name="card" /> New card</a>
	</header>

	<div class="row">
		<input
			type="search"
			placeholder="Search flyer, rocket, motor or code"
			bind:value={q}
			aria-label="Search cards"
			style="max-width: 420px"
		/>
		<div class="segmented" role="radiogroup" aria-label="Status">
			<label><input type="radio" bind:group={status} value="all" />All ({data.cards.length})</label>
			{#each Object.keys(STATUS_LABELS) as s (s)}
				{#if count(s as CardStatus)}
					<label>
						<input type="radio" bind:group={status} value={s} />{STATUS_LABELS[s as CardStatus]} ({count(
							s as CardStatus
						)})
					</label>
				{/if}
			{/each}
		</div>
	</div>

	<div class="stack" style="--gap: 8px">
		{#each filtered as card (card.id)}
			<CardRow {card} href="/cards/{card.id}" showStatus />
		{:else}
			<p class="muted">{data.cards.length ? 'No cards match.' : 'No cards for this launch yet.'}</p>
		{/each}
	</div>
</div>
