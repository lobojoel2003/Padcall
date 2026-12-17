<script lang="ts">
	import { formatCode } from '#lib/cardcode.ts';
	import type { Card } from '#lib/types.ts';
	import ClassBadge from './ClassBadge.svelte';
	import StatusPill from './StatusPill.svelte';

	let {
		card,
		href,
		showStatus = false,
		note = ''
	}: { card: Card; href: string; showStatus?: boolean; note?: string } = $props();
</script>

<a class="card-row" {href} data-card={card.id}>
	<ClassBadge motorClass={card.motorClass} />
	<span class="main">
		<strong>{card.purged ? 'Purged card' : card.rocketName}</strong>
		<span class="muted">
			{card.purged ? card.kit : card.flyerName} ·
			<span class="mono">
				{card.motors.map((m) => (m.count > 1 ? `${m.count}×${m.designation}` : m.designation)).join(' + ')}
			</span>
		</span>
	</span>
	<span class="side">
		<span class="mono code">{formatCode(card.id)}</span>
		{#if showStatus}<StatusPill status={card.status} pad={card.padLabel} />{/if}
		{#if note}<span class="small muted">{note}</span>{/if}
	</span>
</a>

<style>
	.card-row {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 12px 14px;
		border: 2px solid var(--line);
		border-radius: 12px;
		text-decoration: none;
		background: var(--panel);
	}
	.card-row:hover {
		background: var(--bg-2);
	}
	.main {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
	}
	.main strong {
		font-size: 1.1rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.main .muted {
		font-size: 0.9rem;
		font-weight: 600;
	}
	.side {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 4px;
	}
	.code {
		font-weight: 900;
		letter-spacing: 0.06em;
	}
</style>
