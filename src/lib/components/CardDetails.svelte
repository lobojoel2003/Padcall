<script lang="ts">
	import { CERT_LABELS, ORGS, launcherLabel, recoveryLabel, type Card, type Units } from '#lib/types.ts';
	import { formatDiameter, formatLength, formatMass } from '#lib/units.ts';

	let { card, units }: { card: Card; units: Units } = $props();
	const org = $derived(ORGS.find((o) => o.value === card.flyerOrg)?.label ?? '');
</script>

{#if card.purged}
	<p class="notice info">
		Personal details on this card were purged under the club’s retention policy. Flight data remains for statistics.
	</p>
{/if}

<dl class="details">
	{#if !card.purged}
		<div class="wide">
			<dt>Flyer</dt>
			<dd data-testid="flyer">{card.flyerName}{card.junior ? ' (under 18)' : ''}</dd>
		</div>
		<div>
			<dt>Membership</dt>
			<dd>{card.flyerOrg === 'none' ? 'Not a member' : `${org} ${card.memberNo || '—'}`}</dd>
		</div>
	{/if}
	<div>
		<dt>Certification</dt>
		<dd>{CERT_LABELS[card.certLevel]}</dd>
	</div>
	{#if !card.purged}
		<div class="wide">
			<dt>Rocket</dt>
			<dd data-testid="rocket">{card.rocketName}</dd>
		</div>
	{/if}
	<div>
		<dt>Kit</dt>
		<dd>{card.kit || '—'}</dd>
	</div>
	{#if !card.purged}<div>
			<dt>Colors</dt>
			<dd>{card.color || '—'}</dd>
		</div>{/if}
	<div>
		<dt>Length</dt>
		<dd>{formatLength(card.lengthMm, units)}</dd>
	</div>
	<div>
		<dt>Diameter</dt>
		<dd>{formatDiameter(card.diameterMm, units)}</dd>
	</div>
	<div>
		<dt>Liftoff mass</dt>
		<dd>{formatMass(card.massG, units)}</dd>
	</div>
	<div>
		<dt>Recovery</dt>
		<dd>{recoveryLabel(card.recovery)}</dd>
	</div>
	<div>
		<dt>Launcher</dt>
		<dd>{launcherLabel(card.launcher)}</dd>
	</div>
	<div class="wide">
		<dt>Motors</dt>
		<dd class="motors mono">
			{#each card.motors as m, i (i)}
				<span>{m.count > 1 ? `${m.count} × ` : ''}{m.designation}{m.impulse ? ` (${m.impulse} N·s)` : ''}</span>
			{/each}
			{#if card.stages > 1}<span class="pill">{card.stages} stages</span>{/if}
		</dd>
	</div>
	{#if card.firstFlight || card.headsUp || card.certAttempt}
		<div class="wide">
			<dt>Flags</dt>
			<dd class="row" style="--gap: 6px">
				{#if card.headsUp}<span class="pill warn">Heads-up</span>{/if}
				{#if card.firstFlight}<span class="pill info">First flight</span>{/if}
				{#if card.certAttempt}<span class="pill solid">Level {card.certAttempt} cert attempt</span>{/if}
			</dd>
		</div>
	{/if}
	{#if card.notes && !card.purged}
		<div class="wide">
			<dt>Notes</dt>
			<dd class="notes">{card.notes}</dd>
		</div>
	{/if}
</dl>

<style>
	.details {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 12px 18px;
		margin: 0;
	}
	.wide {
		grid-column: 1 / -1;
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
		font-size: 1.05rem;
	}
	.motors {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		align-items: center;
		font-size: 1.25rem;
	}
	.notes {
		font-weight: 600;
		white-space: pre-wrap;
	}
</style>
