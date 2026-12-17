<script lang="ts">
	import { assessCard } from '#lib/safety.ts';
	import { CERT_LABELS, type CardInput, type CertLevel, type Units } from '#lib/types.ts';
	import { formatDistance } from '#lib/units.ts';
	import ClassBadge from './ClassBadge.svelte';
	import Icon from './Icon.svelte';

	let {
		card,
		units,
		verifiedCert,
		compact = false
	}: { card: CardInput; units: Units; verifiedCert?: CertLevel; compact?: boolean } = $props();

	const report = $derived(assessCard(card, verifiedCert));
	const hasMotor = $derived(report.impulse.motorCount > 0);
	const impulse = $derived(
		`${report.impulse.exact ? '' : '≤ '}${report.impulse.total >= 100 ? Math.round(report.impulse.total).toLocaleString('en-US') : +report.impulse.total.toFixed(2)} N·s`
	);
</script>

<section class="safety" class:compact aria-label="Safety summary" aria-live="polite">
	<div class="head">
		{#if hasMotor}
			<ClassBadge motorClass={report.impulse.motorClass} size={compact ? 'md' : 'lg'} />
		{:else}
			<span class="placeholder" aria-hidden="true">?</span>
		{/if}
		<dl>
			<div>
				<dt>Installed impulse</dt>
				<dd data-testid="impulse">{hasMotor ? impulse : '—'}</dd>
			</div>
			<div>
				<dt>Needs</dt>
				<dd data-testid="required-cert">
					{hasMotor ? (report.requiredCert ? CERT_LABELS[report.requiredCert] : 'Model rocket') : '—'}
				</dd>
			</div>
			<div>
				<dt>Minimum distance</dt>
				<dd>{hasMotor ? formatDistance(report.minDistanceFt, units) : '—'}</dd>
			</div>
			{#if report.thrustToWeight}
				<div>
					<dt>Thrust : weight</dt>
					<dd>{report.thrustToWeight.toFixed(1)} : 1</dd>
				</div>
			{/if}
		</dl>
	</div>

	{#if report.checks.length}
		<ul class="checks">
			{#each report.checks as check (check.id)}
				<li class={check.level} data-check={check.id} data-level={check.level}>
					<span class="mark">
						<Icon name={check.level === 'ok' ? 'check' : check.level === 'warn' ? 'warn' : 'x'} size={18} />
						<span class="sr-only">{check.level === 'ok' ? 'OK' : check.level === 'warn' ? 'Caution' : 'Problem'}:</span>
					</span>
					<span>
						<strong>{check.title}</strong>
						{#if !compact}<span class="detail">{check.detail}</span>{/if}
					</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">Add a motor to see the safety summary.</p>
	{/if}
</section>

<style>
	.safety {
		display: grid;
		gap: 14px;
	}
	.head {
		display: flex;
		gap: 16px;
		align-items: center;
	}
	.placeholder {
		display: grid;
		place-items: center;
		width: 92px;
		height: 84px;
		border: 4px dashed var(--line-soft);
		border-radius: 16px;
		font-size: 2.4rem;
		font-weight: 900;
		color: var(--muted);
	}
	.compact .placeholder {
		width: 48px;
		height: 44px;
		font-size: 1.3rem;
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 6px 16px;
		flex: 1;
	}
	dt {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
		font-weight: 800;
	}
	dd {
		margin: 0;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.checks {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.checks li {
		display: flex;
		gap: 10px;
		align-items: flex-start;
		padding: 8px 10px;
		border: 2px solid currentColor;
		border-radius: 10px;
	}
	.checks li strong {
		display: block;
	}
	.detail {
		display: block;
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--ink);
	}
	.mark {
		flex: none;
		display: grid;
		place-items: center;
		margin-top: 1px;
	}
	.ok {
		color: var(--ok);
		background: var(--ok-bg);
	}
	.warn {
		color: var(--warn);
		background: var(--warn-bg);
	}
	.fail {
		color: var(--fail);
		background: var(--fail-bg);
	}
</style>
