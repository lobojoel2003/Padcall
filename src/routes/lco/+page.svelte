<script lang="ts">
	import { enhance } from '$app/forms';
	import ClassBadge from '#lib/components/ClassBadge.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PadBoard from '#lib/components/PadBoard.svelte';
	import { COUNTDOWN, RANGE_HOLD } from '#lib/callout.ts';
	import { formatCode } from '#lib/cardcode.ts';
	import type { BoardCard, QueueEntry } from '#lib/board.ts';
	import { canSpeak, speak } from '#lib/speech.ts';
	import { OUTCOMES, launcherLabel, type Pad } from '#lib/types.ts';

	let { data, form } = $props();
	const board = $derived(data.board);

	let placingId = $state<string | null>(null);
	let selectedPadId = $state<number | null>(null);
	let voice = $state(true);

	const placing = $derived<QueueEntry | null>(board.queue.find((q) => q.id === placingId) ?? null);
	const selected = $derived<BoardCard | null>(board.onPads.find((c) => c.padId === selectedPadId) ?? null);
	const range = $derived(data.launch?.rangeStatus ?? 'closed');

	// Drop stale selections when another device changes the board.
	$effect(() => {
		if (placingId && !placing) placingId = null;
		if (selectedPadId !== null && !selected) selectedPadId = null;
	});

	function say(text: string) {
		if (voice) speak(text, data.settings.speechRate);
	}

	function choosePad(pad: Pad, occupant: BoardCard | null) {
		if (placing) {
			if (!rackForm || !rackPad || !rackCard) return;
			rackPad.value = String(pad.id);
			rackCard.value = placing.id;
			rackForm.requestSubmit();
			return;
		}
		selectedPadId = occupant ? pad.id : null;
	}

	let rackForm = $state<HTMLFormElement>();
	let rackPad = $state<HTMLInputElement>();
	let rackCard = $state<HTMLInputElement>();

	const after = () => {
		return async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => {
			await update({ reset: false });
		};
	};
</script>

<div class="lco">
	<div class="controls row spread">
		<div class="row">
			<h1 class="sr-only">Pad board</h1>
			<form method="POST" action="?/range" use:enhance={after} class="segmented range" aria-label="Range status">
				<button
					class="seg"
					class:on={range === 'open'}
					name="status"
					value="open"
					disabled={!data.launch}
					data-testid="range-open"
				>
					<Icon name="play" size={18} /> Range open
				</button>
				<button
					class="seg hold"
					class:on={range === 'hold'}
					name="status"
					value="hold"
					disabled={!data.launch}
					onclick={() => say(RANGE_HOLD.speech)}
					data-testid="range-hold"
				>
					<Icon name="pause" size={18} /> Hold
				</button>
			</form>
			<button class="btn" onclick={() => say(COUNTDOWN.speech)} disabled={range !== 'open'}>
				<Icon name="speaker" /> Countdown
			</button>
		</div>
		{#if canSpeak()}
			<label class="check"><input type="checkbox" bind:checked={voice} /> Speak calls aloud</label>
		{/if}
	</div>

	{#if form?.message}<div class="notice fail" role="alert">{form.message}</div>{/if}
	{#if !data.launch}<div class="notice warn">No launch is open. Open one in <a href="/settings">Settings</a>.</div>{/if}

	<div class="layout">
		<aside class="queue">
			<h2 class="section-title">Ready for a pad ({board.queue.length})</h2>
			{#each board.queue as entry (entry.id)}
				<article class="entry" class:active={placingId === entry.id} data-queue={entry.id}>
					<div class="row" style="--gap: 10px; flex-wrap: nowrap">
						<ClassBadge motorClass={entry.motorClass} />
						<div class="who">
							<strong>{entry.rocketName}</strong>
							<span>{entry.flyerName}</span>
						</div>
						<span class="mono code">{formatCode(entry.id)}</span>
					</div>
					<div class="meta">
						<span class="mono">{entry.motors}</span> · {launcherLabel(entry.launcher)}
						{#if entry.headsUp}<span class="pill warn">Heads-up</span>{/if}
						{#if entry.certAttempt}<span class="pill solid">L{entry.certAttempt} cert</span>{/if}
					</div>
					{#if entry.suggestions.length}
						<div class="suggest">
							{#each entry.suggestions.slice(0, 3) as s, i (s.padId)}
								<form method="POST" action="?/rack" use:enhance={after}>
									<input type="hidden" name="cardId" value={entry.id} />
									<input type="hidden" name="padId" value={s.padId} />
									<button
										class="btn small"
										class:primary={i === 0}
										title={s.reasons.join(' · ')}
										data-testid="suggest-{s.label}"
									>
										{i === 0 ? '★ ' : ''}{s.label}
									</button>
								</form>
							{/each}
							<button
								type="button"
								class="btn small ghost"
								onclick={() => {
									placingId = placingId === entry.id ? null : entry.id;
									selectedPadId = null;
								}}
							>
								{placingId === entry.id ? 'Cancel' : 'Other pad…'}
							</button>
						</div>
					{:else}
						<p class="notice warn small">{entry.noPad}</p>
					{/if}
				</article>
			{:else}
				<p class="muted">Flights appear here after the RSO passes them.</p>
			{/each}

			{#if board.recent.length}
				<h2 class="section-title" style="margin-top: 22px">Recent flights</h2>
				<ul class="recent">
					{#each board.recent as r (r.id)}
						<li>
							<a href="/cards/{r.id}"><strong>{r.padLabel}</strong> {r.rocketName}</a>
							<span class="pill {r.outcome === 'nominal' ? 'ok' : r.outcome === 'recovery-issue' ? 'warn' : 'fail'}">
								{OUTCOMES.find((o) => o.value === r.outcome)?.short}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</aside>

		<section class="main">
			{#if placing}
				<div class="notice info row spread placing">
					<span>Tap a pad for <strong>{placing.rocketName}</strong>. Outlined pads fit; ★ is the best fit.</span>
					<button class="btn small" onclick={() => (placingId = null)}>Cancel</button>
				</div>
			{/if}
			<PadBoard
				racks={board.racks}
				pads={board.pads}
				onPads={board.onPads}
				units={data.settings.units}
				eligible={placing ? placing.suggestions.map((s) => s.padId) : null}
				rejections={placing?.rejections ?? {}}
				{selectedPadId}
				onpad={choosePad}
			/>
		</section>
	</div>

	{#if selected}
		<div class="call-panel" role="dialog" aria-label="Pad {selected.padLabel}">
			<div class="wrap stack" style="--gap: 14px">
				<div class="row spread">
					<div class="row" style="--gap: 10px">
						<span class="pad-label">{selected.padLabel}</span>
						<ClassBadge motorClass={selected.motorClass} />
						<a class="mono" href="/cards/{selected.id}">{formatCode(selected.id)}</a>
					</div>
					<button class="btn small ghost" onclick={() => (selectedPadId = null)} aria-label="Close">
						<Icon name="x" />
					</button>
				</div>
				<p class="call-text" data-testid="call-text">{selected.call.text}</p>
				<div class="row">
					<form method="POST" action="?/called" use:enhance={after}>
						<input type="hidden" name="cardId" value={selected.id} />
						<button
							class="btn primary big"
							onclick={() => say(selected!.call.speech)}
							disabled={range !== 'open'}
							data-testid="call"
						>
							<Icon name="speaker" />
							{selected.calledAt ? 'Call again' : 'Call flight'}
						</button>
					</form>
					<button class="btn big" onclick={() => say(COUNTDOWN.speech)} disabled={range !== 'open'}>Countdown</button>
					<form method="POST" action="?/misfire" use:enhance={after}>
						<input type="hidden" name="cardId" value={selected.id} />
						<button class="btn big">Misfire{selected.misfires ? ` (${selected.misfires})` : ''}</button>
					</form>
				</div>
				<div class="outcomes">
					<span class="small"><strong>Launched?</strong> Record how it flew:</span>
					<div class="row" style="--gap: 8px">
						{#each OUTCOMES as o (o.value)}
							<form method="POST" action="?/launched" use:enhance={after}>
								<input type="hidden" name="cardId" value={selected.id} />
								<button
									class="btn"
									class:ok={o.value === 'nominal'}
									class:danger={o.value === 'cato' || o.value === 'lost'}
									name="outcome"
									value={o.value}
									data-testid="outcome-{o.value}"
								>
									{o.label}
								</button>
							</form>
						{/each}
					</div>
				</div>
				<div class="row">
					<form method="POST" action="?/unrack" use:enhance={after}>
						<input type="hidden" name="cardId" value={selected.id} />
						<button class="btn small ghost">Take off pad</button>
					</form>
					<form method="POST" action="?/scrub" use:enhance={after}>
						<input type="hidden" name="cardId" value={selected.id} />
						<button class="btn small ghost">Scrub flight</button>
					</form>
				</div>
			</div>
		</div>
	{/if}

	<form method="POST" action="?/rack" use:enhance={after} bind:this={rackForm} hidden>
		<input name="cardId" bind:this={rackCard} />
		<input name="padId" bind:this={rackPad} />
	</form>
</div>

<style>
	.lco {
		display: grid;
		gap: 16px;
		padding-bottom: 260px;
	}
	.range {
		border-width: 3px;
	}
	.seg {
		font: inherit;
		font-weight: 900;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 10px 18px;
		min-height: 52px;
		border: 0;
		background: var(--panel);
		color: var(--ink);
		cursor: pointer;
	}
	.seg + .seg {
		border-left: 3px solid var(--line);
	}
	.seg.on {
		background: var(--ok);
		color: #fff;
	}
	.seg.hold.on {
		background: var(--warn-bg);
		color: var(--warn);
	}
	.layout {
		display: grid;
		grid-template-columns: 340px minmax(0, 1fr);
		gap: 18px;
		align-items: start;
	}
	@media (max-width: 900px) {
		.layout {
			grid-template-columns: 1fr;
		}
	}
	.queue {
		display: grid;
		gap: 10px;
	}
	.entry {
		border: 3px solid var(--line);
		border-radius: 12px;
		padding: 10px;
		background: var(--panel);
		display: grid;
		gap: 8px;
	}
	.entry.active {
		outline: 5px solid var(--accent);
	}
	.who {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1;
	}
	.who strong,
	.who span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.who span {
		font-size: 0.85rem;
		font-weight: 600;
	}
	.code {
		font-weight: 900;
		font-size: 0.85rem;
	}
	.meta {
		font-size: 0.85rem;
		font-weight: 700;
		display: flex;
		gap: 6px;
		align-items: center;
		flex-wrap: wrap;
	}
	.suggest {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
	}
	.suggest form {
		margin: 0;
	}
	.recent {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.recent li {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		align-items: center;
		font-size: 0.9rem;
	}
	.placing {
		margin-bottom: 12px;
	}
	.call-panel {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		background: var(--bg);
		border-top: 5px solid var(--line);
		padding: 16px 0 22px;
		z-index: 6;
		box-shadow: 0 -10px 30px rgb(0 0 0 / 0.2);
		max-height: 70vh;
		overflow-y: auto;
	}
	.call-panel form {
		margin: 0;
	}
	.pad-label {
		font-size: 2.2rem;
		font-weight: 900;
		line-height: 1;
	}
	.call-text {
		font-size: clamp(1.3rem, 2.4vw, 1.9rem);
		font-weight: 800;
		line-height: 1.3;
		margin: 0;
	}
	.outcomes {
		display: grid;
		gap: 8px;
		border-top: 2px solid var(--line-soft);
		padding-top: 12px;
	}
</style>
