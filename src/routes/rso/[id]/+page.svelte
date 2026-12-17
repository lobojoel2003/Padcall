<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount, untrack } from 'svelte';
	import CardDetails from '#lib/components/CardDetails.svelte';
	import ClassBadge from '#lib/components/ClassBadge.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import SafetyPanel from '#lib/components/SafetyPanel.svelte';
	import SignaturePad from '#lib/components/SignaturePad.svelte';
	import StatusPill from '#lib/components/StatusPill.svelte';
	import { formatCode } from '#lib/cardcode.ts';
	import { assessCard } from '#lib/safety.ts';
	import { CERT_LABELS, RSO_CHECKS, type CertLevel, type RsoChecklist } from '#lib/types.ts';

	let { data, form } = $props();
	const card = $derived(data.card);
	const NAME_KEY = 'padcall:rso-name';

	let verifiedCert = $state<CertLevel>(untrack(() => data.card.verifiedCert ?? data.card.certLevel));
	let checks = $state<RsoChecklist>(
		Object.fromEntries(RSO_CHECKS.map((c) => [c.key, false])) as unknown as RsoChecklist
	);
	let rsoName = $state('');
	let signature = $state<string | null>(null);
	let reason = $state('');
	let mode = $state<'pass' | 'reject'>('pass');
	let submitting = $state(false);

	onMount(() => {
		rsoName = localStorage.getItem(NAME_KEY) ?? '';
	});

	const report = $derived(assessCard(card, verifiedCert));
	const allChecked = $derived(Object.values(checks).every(Boolean));
	const done = $derived(Object.values(checks).filter(Boolean).length);
	const canPass = $derived(
		report.flyable && allChecked && rsoName.trim() !== '' && (!data.settings.requireSignature || Boolean(signature))
	);
	const blockers = $derived(
		[
			!report.flyable && 'safety summary shows a problem',
			!allChecked && `${RSO_CHECKS.length - done} inspection item${RSO_CHECKS.length - done === 1 ? '' : 's'} left`,
			!rsoName.trim() && 'your name',
			data.settings.requireSignature && !signature && 'signature'
		].filter(Boolean) as string[]
	);
	const inspectable = $derived(['submitted', 'rejected', 'approved'].includes(card.status));
</script>

<div class="stack" style="--gap: 22px">
	<p class="muted"><a href="/rso">← RSO table</a></p>
	<header class="head">
		<ClassBadge motorClass={card.motorClass} size="lg" />
		<div>
			<div class="row" style="--gap: 10px">
				<span class="mono code">{formatCode(card.id)}</span>
				<StatusPill status={card.status} pad={card.padLabel} />
				{#if card.source === 'home'}<span class="pill info">Printed at home</span>{/if}
				{#if card.source === 'paper'}<span class="pill">Paper card</span>{/if}
			</div>
			<h1>{card.rocketName}</h1>
			<p class="flyer">{card.flyerName}</p>
		</div>
	</header>

	{#if !inspectable}
		<div class="notice info">
			This card is already {card.status === 'racked' ? `on pad ${card.padLabel}` : card.status}.
			<a href="/cards/{card.id}">View card</a>
		</div>
	{/if}
	{#if form?.message}<div class="notice fail" role="alert">{form.message}</div>{/if}

	<form
		method="POST"
		action={mode === 'pass' ? '?/approve' : '?/reject'}
		use:enhance={() => {
			submitting = true;
			localStorage.setItem(NAME_KEY, rsoName.trim());
			return async ({ update }) => {
				submitting = false;
				await update();
			};
		}}
		class="cols"
	>
		<div class="stack" style="--gap: 22px">
			<section class="panel">
				<h2 class="section-title">Safety summary</h2>
				<div class="cert row">
					<span id="vc"><strong>Certification seen on membership card</strong></span>
					<div class="segmented" role="radiogroup" aria-labelledby="vc">
						{#each [0, 1, 2, 3] as level (level)}
							<label>
								<input type="radio" name="verifiedCert" value={level} bind:group={verifiedCert} />
								{level === 0 ? 'None' : `L${level}`}
							</label>
						{/each}
					</div>
					{#if verifiedCert !== card.certLevel}
						<span class="pill warn">Card says {CERT_LABELS[card.certLevel]}</span>
					{/if}
				</div>
				<SafetyPanel {card} units={data.settings.units} {verifiedCert} />
			</section>

			<section class="panel">
				<h2 class="section-title">Card</h2>
				<CardDetails {card} units={data.settings.units} />
				{#if card.status === 'rejected' && card.rsoReason}
					<p class="notice warn" style="margin-top: 14px">Earlier: {card.rsoReason}</p>
				{/if}
			</section>
		</div>

		<aside class="stack" style="--gap: 22px">
			<section class="panel">
				<div class="row spread">
					<h2 class="section-title" style="flex: 1">Inspection</h2>
					<span class="pill {allChecked ? 'ok' : ''}" data-testid="check-count">{done}/{RSO_CHECKS.length}</span>
				</div>
				<div class="checklist">
					{#each RSO_CHECKS as item (item.key)}
						<label class="tick" class:on={checks[item.key]}>
							<input type="checkbox" name={item.key} bind:checked={checks[item.key]} />
							<span class="box" aria-hidden="true">
								{#if checks[item.key]}<Icon name="check" size={22} />{/if}
							</span>
							<span><strong>{item.label}</strong><small>{item.hint}</small></span>
						</label>
					{/each}
				</div>
			</section>

			<section class="panel stack" style="--gap: 14px">
				<div class="segmented mode" role="radiogroup" aria-label="Decision">
					<label><input type="radio" bind:group={mode} value="pass" /> Pass</label>
					<label><input type="radio" bind:group={mode} value="reject" /> Send back</label>
				</div>
				<label class="field">
					RSO name or initials
					<input name="rsoName" bind:value={rsoName} autocomplete="name" maxlength="60" />
				</label>
				{#if mode === 'reject'}
					<label class="field">
						What needs fixing
						<textarea
							name="reason"
							bind:value={reason}
							maxlength="200"
							placeholder="e.g. Loose fin, chute not protected"></textarea>
					</label>
				{/if}
				<SignaturePad bind:value={signature} label="RSO signature" />
				<input type="hidden" name="signature" value={signature ?? ''} />

				{#if mode === 'pass'}
					<button class="btn ok big block" disabled={!canPass || submitting || !inspectable} data-testid="pass">
						<Icon name="check" /> Pass and sign
					</button>
					{#if blockers.length}<p class="small muted">Still needed: {blockers.join(', ')}.</p>{/if}
				{:else}
					<button class="btn danger big block" disabled={!reason.trim() || submitting || !inspectable}>
						<Icon name="x" /> Send back to flyer
					</button>
				{/if}
			</section>
		</aside>
	</form>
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
	.flyer {
		margin: 0;
		font-weight: 800;
		font-size: 1.15rem;
	}
	.code {
		font-size: 1.5rem;
		font-weight: 900;
		letter-spacing: 0.06em;
	}
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 380px;
		gap: 22px;
		align-items: start;
	}
	@media (max-width: 900px) {
		.cols {
			grid-template-columns: 1fr;
		}
	}
	.cert {
		margin-bottom: 16px;
	}
	.checklist {
		display: grid;
		gap: 8px;
	}
	.tick {
		display: flex;
		gap: 12px;
		align-items: center;
		padding: 10px 12px;
		border: 2px solid var(--line);
		border-radius: 12px;
		cursor: pointer;
		position: relative;
		min-height: 60px;
	}
	.tick input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}
	.tick:has(input:focus-visible) {
		outline: 4px solid var(--focus);
		outline-offset: 2px;
	}
	.tick small {
		display: block;
		font-weight: 500;
		font-size: 0.82rem;
		color: var(--muted);
	}
	.tick.on {
		background: var(--ok-bg);
		border-color: var(--ok);
	}
	.box {
		flex: none;
		width: 34px;
		height: 34px;
		border: 3px solid var(--line);
		border-radius: 8px;
		display: grid;
		place-items: center;
		background: var(--panel);
	}
	.tick.on .box {
		background: var(--ok);
		border-color: var(--ok);
		color: #fff;
	}
	.mode {
		width: 100%;
	}
	.mode label {
		flex: 1;
		justify-content: center;
	}
</style>
