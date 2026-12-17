<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import CardDetails from '#lib/components/CardDetails.svelte';
	import ClassBadge from '#lib/components/ClassBadge.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import SafetyPanel from '#lib/components/SafetyPanel.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import { formatCode } from '#lib/cardcode.ts';
	import { OUTCOMES } from '#lib/types.ts';

	let { data, form } = $props();
	const card = $derived(data.card);
	const editable = $derived(['submitted', 'rejected', 'approved'].includes(card.status));
	const time = (iso: string | null) =>
		iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';

	const steps = $derived([
		{ label: 'Submitted', done: true, at: card.createdAt },
		{
			label: card.status === 'rejected' ? 'Sent back by RSO' : 'Safety check',
			done: Boolean(card.rsoAt),
			at: card.rsoAt,
			fail: card.status === 'rejected'
		},
		{
			label: card.padLabel ? `Pad ${card.padLabel}` : 'On a pad',
			done: Boolean(card.rackedAt) || card.status === 'flown',
			at: card.rackedAt
		},
		{
			label:
				card.status === 'scrubbed'
					? 'Scrubbed'
					: card.outcome
						? (OUTCOMES.find((o) => o.value === card.outcome)?.label ?? 'Flown')
						: 'Flight',
			done: card.status === 'flown' || card.status === 'scrubbed',
			at: card.launchedAt,
			fail: card.status === 'scrubbed' || card.outcome === 'cato' || card.outcome === 'lost'
		}
	]);
</script>

<div class="stack" style="--gap: 22px">
	{#if page.url.searchParams.get('created')}
		<div class="notice ok" role="status" data-testid="created">
			<strong>Card submitted.</strong> Take the rocket to the RSO table and give them code
			<strong class="mono">{formatCode(card.id)}</strong>, or let them scan the QR code below.
		</div>
	{:else if page.url.searchParams.get('updated')}
		<div class="notice ok" role="status">Changes saved. The card is back in the RSO queue.</div>
	{/if}
	{#if form?.message}<div class="notice fail" role="alert">{form.message}</div>{/if}

	<header class="head">
		<ClassBadge motorClass={card.motorClass} size="lg" />
		<div>
			<div class="row" style="--gap: 10px">
				<span class="code mono" data-testid="card-code">{formatCode(card.id)}</span>
				<StatusPill status={card.status} pad={card.padLabel} />
			</div>
			<h1>{card.purged ? 'Purged card' : card.rocketName}</h1>
			{#if !card.purged}<p class="muted">{card.flyerName}</p>{/if}
		</div>
	</header>

	{#if card.status === 'rejected' && card.rsoReason}
		<div class="notice fail">
			<strong>Sent back by the RSO:</strong>
			{card.rsoReason}. Fix it, then edit the card to resubmit.
		</div>
	{/if}

	<ol class="timeline" aria-label="Progress">
		{#each steps as step, i (i)}
			<li class:done={step.done} class:fail={step.fail}>
				<span class="dot">
					{#if step.done}<Icon name={step.fail ? 'x' : 'check'} size={16} />{:else}{i + 1}{/if}
				</span>
				<span>
					<strong>{step.label}</strong>{#if step.at}<small>{time(step.at)}</small>{/if}
				</span>
			</li>
		{/each}
	</ol>

	<div class="cols">
		<div class="stack" style="--gap: 22px">
			<section class="panel">
				<h2 class="section-title">Card</h2>
				<CardDetails {card} units={data.settings.units} />
			</section>
			<section class="panel">
				<h2 class="section-title">Safety summary</h2>
				<SafetyPanel {card} units={data.settings.units} verifiedCert={card.verifiedCert ?? undefined} />
			</section>
			{#if card.status === 'racked' || card.status === 'flown'}
				<section class="panel">
					<h2 class="section-title">LCO call</h2>
					<p class="call">{data.call.text}</p>
				</section>
			{/if}
		</div>

		<aside class="stack" style="--gap: 22px">
			{#if data.qr}
				<section class="panel qr-panel">
					<img class="qr" src={data.qr} alt="QR code for card {formatCode(card.id)}" width="260" height="260" />
					<p class="mono code-small">{formatCode(card.id)}</p>
					<div class="stack" style="--gap: 10px">
						<a class="btn block" href="/cards/{card.id}/card.pdf" target="_blank" rel="noopener">
							<Icon name="print" /> Print card (PDF)
						</a>
						{#if editable}<a class="btn block ghost" href="/cards/{card.id}/edit">
								<Icon name="edit" /> Edit card
							</a>{/if}
						{#if data.officer && (card.status === 'submitted' || card.status === 'rejected' || card.status === 'approved')}
							<a class="btn block ghost" href="/rso/{card.id}"><Icon name="shield" /> Inspect</a>
						{/if}
					</div>
				</section>
			{/if}

			{#if card.rsoAt}
				<section class="panel">
					<h2 class="section-title">Range safety</h2>
					<p>
						{card.status === 'rejected' ? 'Sent back' : 'Passed'} at {time(card.rsoAt)}{card.rsoName
							? ` by ${card.rsoName}`
							: ''}.
						{#if card.verifiedCert != null && card.verifiedCert !== card.certLevel}
							<br />RSO verified Level {card.verifiedCert}.
						{/if}
					</p>
					{#if data.signature}<img class="sig" src={data.signature} alt="RSO signature" />{/if}
				</section>
			{/if}

			{#if data.officer}
				<section class="panel stack" style="--gap: 12px">
					<h2 class="section-title">Officer</h2>
					{#if card.certAttempt > 0 && card.status === 'flown'}
						<form method="POST" action="?/cert" use:enhance class="stack" style="--gap: 8px">
							<span>
								<strong>Level {card.certAttempt} certification</strong>{card.certResult
									? `: ${card.certResult === 'pass' ? 'passed' : 'failed'}`
									: ''}
							</span>
							<div class="row">
								<button class="btn small ok" name="result" value="pass">Passed</button>
								<button class="btn small danger" name="result" value="fail">Failed</button>
							</div>
						</form>
					{/if}
					{#if card.status === 'flown'}
						<form method="POST" action="?/outcome" use:enhance class="stack" style="--gap: 8px">
							<label class="field">
								Outcome
								<select name="outcome" value={card.outcome}>
									{#each OUTCOMES as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
								</select>
							</label>
							<button class="btn small">Correct outcome</button>
						</form>
					{:else if card.status === 'scrubbed'}
						<form method="POST" action="?/restore" use:enhance><button class="btn small">Restore card</button></form>
					{:else}
						<form method="POST" action="?/scrub" use:enhance class="stack" style="--gap: 8px">
							<label class="field">Scrub reason <input name="note" placeholder="Optional" /></label>
							<button class="btn small danger">Scrub this flight</button>
						</form>
					{/if}
				</section>
			{/if}
		</aside>
	</div>
</div>

<style>
	.head {
		display: flex;
		gap: 18px;
		align-items: center;
	}
	.head h1 {
		margin: 6px 0 0;
	}
	.head p {
		margin: 0;
		font-weight: 700;
	}
	.code {
		font-size: 1.6rem;
		font-weight: 900;
		letter-spacing: 0.06em;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 320px;
		gap: 22px;
		align-items: start;
	}
	@media (max-width: 860px) {
		.cols {
			grid-template-columns: 1fr;
		}
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 8px;
	}
	.timeline li {
		display: flex;
		gap: 10px;
		align-items: center;
		border: 2px solid var(--line-soft);
		border-radius: 12px;
		padding: 10px;
		color: var(--muted);
	}
	.timeline li.done {
		border-color: var(--line);
		color: var(--ink);
	}
	.timeline li.fail {
		border-color: var(--fail);
		color: var(--fail);
	}
	.timeline small {
		display: block;
		font-weight: 600;
	}
	.dot {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border-radius: 50%;
		border: 2px solid currentColor;
		font-weight: 900;
		flex: none;
	}
	.done .dot {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--ink);
	}
	.fail .dot {
		background: var(--fail);
		border-color: var(--fail);
		color: #fff;
	}
	@media (max-width: 640px) {
		.timeline {
			grid-template-columns: 1fr 1fr;
		}
	}
	.qr-panel {
		text-align: center;
	}
	.qr {
		display: block;
		background: #fff;
		border-radius: 8px;
		padding: 6px;
		width: 100%;
		max-width: 260px;
		height: auto;
		margin: 0 auto;
	}
	.code-small {
		font-size: 1.4rem;
		font-weight: 900;
		letter-spacing: 0.08em;
		margin: 8px 0 14px;
	}
	.call {
		font-size: 1.25rem;
		font-weight: 700;
	}
	.sig {
		width: 100%;
		max-height: 110px;
		object-fit: contain;
		background: #fff;
		border: 2px solid var(--line-soft);
		border-radius: 8px;
	}
</style>
