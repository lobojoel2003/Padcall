<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import BarList from '#lib/components/BarList.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { CLASS_MAX_IMPULSE, MOTOR_CLASSES, classIndex } from '#lib/motors.ts';
	import { impulseSummary } from '#lib/stats.ts';
	import { OUTCOMES } from '#lib/types.ts';

	let { data, form } = $props();
	const s = $derived(data.stats);

	// Ordered categories: show the full run of classes so gaps read as zero.
	const classRows = $derived.by(() => {
		if (!s.byClass.length) return [];
		const lo = classIndex(s.byClass[0].motorClass);
		const hi = classIndex(s.byClass[s.byClass.length - 1].motorClass);
		return MOTOR_CLASSES.slice(lo, hi + 1).map((c) => ({
			label: c,
			value: s.byClass.find((b) => b.motorClass === c)?.flights ?? 0,
			note: `up to ${CLASS_MAX_IMPULSE[c].toLocaleString('en-US')} N·s`
		}));
	});
	const outcomeRows = $derived(OUTCOMES.map((o) => ({ label: o.short, value: s.byOutcome[o.value], note: o.label })));
	// Hours are ordered too: show quiet hours between the first and last flight.
	const hourRows = $derived.by(() => {
		if (!s.byHour.length) return [];
		const first = s.byHour[0].hour;
		const last = s.byHour[s.byHour.length - 1].hour;
		return Array.from({ length: last - first + 1 }, (_, i) => first + i).map((hour) => ({
			label: `${String(hour).padStart(2, '0')}:00`,
			value: s.byHour.find((h) => h.hour === hour)?.flights ?? 0
		}));
	});
	const date = (iso: string) =>
		new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });

	function choose(e: Event) {
		const v = (e.currentTarget as HTMLSelectElement).value;
		goto(`/stats?launch=${v}`, { reset: false });
	}
</script>

<div class="stack" style="--gap: 26px">
	<header class="row spread">
		<div>
			<h1>Stats</h1>
			<p class="muted">
				{data.allTime
					? 'Every launch on this field computer'
					: data.selected
						? `${data.selected.name} · ${data.selected.date}`
						: 'No launches yet'}
			</p>
		</div>
		{#if data.launches.length}
			<label class="field" style="min-width: 260px">
				Launch
				<select onchange={choose} value={data.allTime ? 'all' : String(data.selected?.id ?? '')}>
					{#each data.launches as l (l.id)}<option value={String(l.id)}>
							{l.date} · {l.name}{l.closedAt ? '' : ' (open)'}
						</option>{/each}
					<option value="all">All launches</option>
				</select>
			</label>
		{/if}
	</header>

	<section class="tiles" aria-label="Headline numbers">
		<div class="tile big"><span>Flights</span><strong data-testid="stat-flights">{s.flights}</strong></div>
		<div class="tile"><span>Flyers</span><strong>{s.flyers}</strong></div>
		<div class="tile">
			<span>Total impulse</span><strong>{Math.round(s.impulse).toLocaleString('en-US')}<small> N·s</small></strong><em>
				{s.impulseExact ? '' : 'upper bound · '}{impulseSummary(s.impulse).split(', ')[1] ?? ''}
			</em>
		</div>
		<div class="tile"><span>High power</span><strong>{s.highPowerFlights}</strong></div>
		<div class="tile"><span>Junior flights</span><strong>{s.juniorFlights}</strong></div>
		<div class="tile"><span>First flights</span><strong>{s.firstFlights}</strong></div>
		<div class="tile"><span>Cards</span><strong>{s.cards}</strong><em>{s.rejections} sent back by RSO</em></div>
		<div class="tile"><span>Misfires</span><strong>{s.misfires}</strong></div>
	</section>

	<div class="grid two" style="--gap: 22px">
		<section class="panel"><BarList title="Flights by motor class" rows={classRows} /></section>
		<section class="panel"><BarList title="How they flew" rows={outcomeRows} /></section>
		<section class="panel"><BarList title="Flights by hour" rows={hourRows} /></section>
		<section class="panel stack" style="--gap: 14px">
			<h2 class="section-title">Highlights</h2>
			<dl class="facts">
				<div>
					<dt>Biggest motor</dt>
					<dd>
						{s.biggest ? `${s.biggest.motorClass} · ${Math.round(s.biggest.impulse).toLocaleString('en-US')} N·s` : '—'}
					</dd>
				</div>
				<div>
					<dt>Busiest pad</dt>
					<dd>
						{s.busiestPad
							? `${s.busiestPad.label} · ${s.busiestPad.flights} flight${s.busiestPad.flights === 1 ? '' : 's'}`
							: '—'}
					</dd>
				</div>
			</dl>
			{#if s.certs.length}
				<table class="data">
					<thead><tr><th>Certification</th><th class="num">Attempts</th><th class="num">Passed</th></tr></thead>
					<tbody>
						{#each s.certs as c (c.level)}<tr>
								<td>Level {c.level}</td><td class="num">{c.attempts}</td><td class="num">{c.passes}</td>
							</tr>{/each}
					</tbody>
				</table>
			{/if}
			{#if s.topKits.length}
				<table class="data">
					<thead><tr><th>Most flown kits</th><th class="num">Flights</th></tr></thead>
					<tbody>
						{#each s.topKits as k (k.kit)}<tr><td>{k.kit}</td><td class="num">{k.flights}</td></tr>{/each}
					</tbody>
				</table>
			{/if}
		</section>
	</div>

	{#if data.selected}
		{@const launch = data.selected}
		<section class="panel stack" style="--gap: 14px">
			<h2 class="section-title">Data and privacy</h2>
			{#if launch.purgedAt}
				<p class="notice ok">Personal data was purged on {date(launch.purgedAt)}. These statistics are anonymous.</p>
			{:else if data.purgeAt}
				<p class="notice info">
					Names, membership numbers and signatures will be purged on <strong>{date(data.purgeAt)}</strong> under the
					club’s {data.settings.retentionDays}-day retention policy.
				</p>
			{:else if !launch.closedAt}
				<p class="notice info">
					Personal data is kept while the launch is open{data.settings.retentionDays != null
						? `, then purged ${data.settings.retentionDays} days after it closes`
						: ''}.
				</p>
			{:else}
				<p class="notice warn">Retention is off: personal data from this launch is kept until an officer purges it.</p>
			{/if}
			<div class="row">
				<a class="btn" href="/stats/{launch.id}/flights.csv" download><Icon name="download" /> Flights CSV</a>
				{#if data.officer && !launch.purgedAt}
					<a class="btn ghost" href="/stats/{launch.id}/flights.csv?personal=1" download>CSV with names</a>
				{/if}
				<a class="btn ghost" href="/stats/{launch.id}/stats.json" target="_blank">JSON</a>
				{#if data.officer}
					<form method="POST" action="?/sync" use:enhance>
						<input type="hidden" name="launchId" value={launch.id} />
						<button class="btn primary" disabled={!data.syncConfigured}>
							<Icon name="sync" /> Sync to club website
						</button>
					</form>
				{/if}
			</div>
			{#if form?.synced}<p class="notice ok" role="status">{form.synced}</p>{/if}
			{#if form?.message}<p class="notice fail" role="alert">{form.message}</p>{/if}
			{#if launch.syncedAt}<p class="small muted">Last synced {date(launch.syncedAt)}.</p>{/if}
			{#if data.officer && !data.syncConfigured}<p class="small muted">
					Add the club website address in <a href="/settings#sync">Settings</a> to enable sync.
				</p>{/if}
		</section>
	{/if}
</div>

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		gap: 12px;
	}
	.tile {
		border: 3px solid var(--line);
		border-radius: 14px;
		padding: 12px 14px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		background: var(--panel);
	}
	.tile span {
		font-size: 0.78rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
	}
	.tile strong {
		font-size: 2rem;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}
	.tile strong small {
		font-size: 1rem;
	}
	.tile em {
		font-style: normal;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--muted);
	}
	.tile.big {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--ink);
	}
	.tile.big span {
		color: inherit;
		opacity: 0.8;
	}
	.facts {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}
	.facts dt {
		font-size: 0.75rem;
		text-transform: uppercase;
		font-weight: 800;
		color: var(--muted);
		letter-spacing: 0.06em;
	}
	.facts dd {
		margin: 0;
		font-weight: 900;
		font-size: 1.2rem;
	}
</style>
