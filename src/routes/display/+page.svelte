<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PadBoard from '#lib/components/PadBoard.svelte';
	import { OUTCOMES } from '#lib/types.ts';

	let { data } = $props();
	let clock = $state('');

	onMount(() => {
		const tick = () => (clock = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
		tick();
		const t = setInterval(tick, 10_000);
		return () => clearInterval(t);
	});

	const range = $derived(data.launch?.rangeStatus ?? 'closed');
</script>

<div class="display">
	<header class="bar range-{range}">
		<div class="brand">
			<img src="/favicon.svg" alt="" width="48" height="48" />
			<div>
				<strong>{data.launch?.name ?? data.settings.clubName}</strong>
				<span>{data.settings.clubName}</span>
			</div>
		</div>
		<div class="status" data-testid="display-range">
			<Icon name={range === 'hold' ? 'pause' : range === 'open' ? 'play' : 'x'} size={40} />
			{range === 'open' ? 'RANGE OPEN' : range === 'hold' ? 'RANGE ON HOLD' : 'RANGE CLOSED'}
		</div>
		<div class="clock mono">{clock}</div>
	</header>

	<main>
		{#if data.lastCall}
			<section class="call">
				<span class="label">Now calling · pad {data.lastCall.pad}</span>
				<p>{data.lastCall.text}</p>
			</section>
		{/if}

		<PadBoard
			racks={data.board.racks}
			pads={data.board.pads}
			onPads={data.board.onPads}
			units={data.settings.units}
			big
		/>

		<footer class="foot">
			<span><strong>{data.waiting}</strong> flight{data.waiting === 1 ? '' : 's'} waiting for a pad</span>
			{#if data.board.recent.length}
				<span class="recent">
					Last flights:
					{#each data.board.recent.slice(0, 4) as r (r.id)}
						<span class="pill">
							{r.padLabel} · {r.rocketName} · {OUTCOMES.find((o) => o.value === r.outcome)?.short}
						</span>
					{/each}
				</span>
			{/if}
		</footer>
	</main>
</div>

<style>
	.display {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
	}
	.bar {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 16px;
		padding: 14px 24px;
		border-bottom: 6px solid var(--line);
	}
	.range-open .status {
		background: var(--ok);
		color: #fff;
	}
	.range-hold .status {
		background: var(--warn-bg);
		color: var(--warn);
		border-color: var(--warn);
	}
	.range-closed .status {
		background: var(--fail-bg);
		color: var(--fail);
	}
	.brand {
		display: flex;
		gap: 12px;
		align-items: center;
	}
	.brand div {
		display: flex;
		flex-direction: column;
		line-height: 1.1;
	}
	.brand strong {
		font-size: 1.6rem;
		font-weight: 900;
	}
	.brand span {
		color: var(--muted);
		font-weight: 700;
	}
	.status {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: clamp(1.6rem, 3.5vw, 2.8rem);
		font-weight: 900;
		letter-spacing: 0.03em;
		padding: 8px 26px;
		border: 4px solid var(--line);
		border-radius: 16px;
	}
	.clock {
		justify-self: end;
		font-size: 2.2rem;
		font-weight: 900;
	}
	main {
		padding: 20px 24px;
		display: grid;
		gap: 18px;
		flex: 1;
		align-content: start;
	}
	.call {
		border: 4px solid var(--line);
		border-left-width: 16px;
		border-left-color: var(--accent);
		border-radius: 16px;
		padding: 14px 20px;
	}
	.call .label {
		font-weight: 900;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}
	.call p {
		margin: 4px 0 0;
		font-size: clamp(1.5rem, 3vw, 2.4rem);
		font-weight: 800;
		line-height: 1.25;
	}
	.foot {
		display: flex;
		justify-content: space-between;
		gap: 16px;
		flex-wrap: wrap;
		font-size: 1.2rem;
		font-weight: 700;
	}
	.recent {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		align-items: center;
	}
</style>
