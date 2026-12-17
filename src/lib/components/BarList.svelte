<script lang="ts">
	/**
	 * A single-series horizontal bar chart: one hue, value at the bar tip,
	 * per-bar tooltip, and a table view for screen readers and print.
	 */
	let {
		title,
		rows,
		unit = 'flights'
	}: { title: string; rows: { label: string; value: number; note?: string }[]; unit?: string } = $props();

	const max = $derived(Math.max(1, ...rows.map((r) => r.value)));
	let hover = $state<number | null>(null);
</script>

<figure class="chart">
	<figcaption>{title}</figcaption>
	{#if rows.length}
		<div class="bars" role="list">
			{#each rows as row, i (row.label)}
				<div
					class="bar-row"
					role="listitem"
					aria-label="{row.label}: {row.value} {unit}"
					onpointerenter={() => (hover = i)}
					onpointerleave={() => (hover = null)}
				>
					<span class="label">{row.label}</span>
					<span class="track">
						{#if row.value > 0}
							<span class="bar" style="width: {(row.value / max) * 100}%"></span>
						{/if}
						<span class="value">{row.value.toLocaleString('en-US')}</span>
					</span>
					{#if hover === i}
						<span class="tip" role="tooltip">
							<strong>{row.label}</strong>
							{row.value.toLocaleString('en-US')}
							{unit}{row.note ? ` · ${row.note}` : ''}
						</span>
					{/if}
				</div>
			{/each}
		</div>
		<details class="table-view">
			<summary>Show as table</summary>
			<table class="data">
				<thead><tr><th>{title}</th><th class="num">{unit}</th></tr></thead>
				<tbody>
					{#each rows as row (row.label)}
						<tr><td>{row.label}{row.note ? ` (${row.note})` : ''}</td><td class="num">{row.value}</td></tr>
					{/each}
				</tbody>
			</table>
		</details>
	{:else}
		<p class="muted">No flights yet.</p>
	{/if}
</figure>

<style>
	.chart {
		margin: 0;
	}
	figcaption {
		font-weight: 900;
		margin-bottom: 12px;
	}
	.bars {
		display: grid;
		gap: 6px;
	}
	.bar-row {
		position: relative;
		display: grid;
		grid-template-columns: 7.5rem minmax(0, 1fr);
		align-items: center;
		gap: 10px;
		min-height: 30px;
		border-radius: 6px;
		outline-offset: 2px;
	}
	.bar-row:hover {
		background: var(--bg-2);
	}
	.label {
		font-weight: 800;
		font-size: 0.9rem;
		text-align: right;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.track {
		display: flex;
		align-items: center;
		gap: 8px;
		border-left: 1px solid var(--line-soft);
		min-height: 24px;
	}
	.bar {
		display: block;
		height: 18px;
		min-width: 4px;
		background: var(--chart-1);
		border-radius: 0 4px 4px 0;
		max-width: calc(100% - 3.5rem);
	}
	.value {
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		font-size: 0.9rem;
		color: var(--ink);
	}
	.tip {
		position: absolute;
		left: 8rem;
		bottom: calc(100% + 4px);
		z-index: 2;
		background: var(--ink);
		color: var(--bg);
		padding: 6px 10px;
		border-radius: 8px;
		font-size: 0.85rem;
		font-weight: 600;
		white-space: nowrap;
		pointer-events: none;
	}
	.tip strong {
		margin-right: 6px;
	}
	.table-view {
		margin-top: 10px;
		font-size: 0.9rem;
	}
	.table-view summary {
		cursor: pointer;
		font-weight: 700;
		color: var(--muted);
	}
	@media print {
		.bars {
			display: none;
		}
		.table-view {
			display: block;
		}
	}
</style>
