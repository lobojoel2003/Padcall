<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon, { type IconName } from '#lib/components/Icon.svelte';
	import { formatDistance } from '#lib/units.ts';

	let { data, form } = $props();

	const stations: { href: string; icon: IconName; title: string; text: string; officer?: boolean }[] = [
		{
			href: '/cards/new',
			icon: 'card',
			title: 'Prep table',
			text: 'Fill in a flight card, or transcribe a paper one.'
		},
		{
			href: '/rso',
			icon: 'shield',
			title: 'RSO table',
			text: 'Scan cards, check certification, inspect and sign.',
			officer: true
		},
		{
			href: '/lco',
			icon: 'pad',
			title: 'LCO pad board',
			text: 'Assign pads, read the call, log each flight.',
			officer: true
		},
		{ href: '/display', icon: 'display', title: 'Range display', text: 'Big-screen board for the flight line.' },
		{ href: '/cards', icon: 'users', title: 'All cards', text: 'Find a card by flyer, rocket or code.' },
		{ href: '/stats', icon: 'chart', title: 'Stats', text: 'Flights, motors and certifications.' }
	];

	const counts = $derived(data.counts);
	const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
</script>

<div class="stack" style="--gap: 28px">
	{#if data.launch}
		<header class="hero">
			<div>
				<p class="eyebrow">Today’s launch</p>
				<h1>{data.launch.name}</h1>
				<p class="muted">
					{data.launch.date}{data.launch.site ? ` · ${data.launch.site}` : ''}{data.launch.waiverFt
						? ` · waiver ${formatDistance(data.launch.waiverFt, data.settings.units)}`
						: ''}
				</p>
			</div>
			{#if counts}
				<dl class="counts">
					<div>
						<dt>Waiting for RSO</dt>
						<dd>{counts.submitted}</dd>
					</div>
					<div>
						<dt>Ready for a pad</dt>
						<dd>{counts.approved}</dd>
					</div>
					<div>
						<dt>On the pads</dt>
						<dd>{counts.racked}</dd>
					</div>
					<div>
						<dt>Flown</dt>
						<dd data-testid="flown-count">{counts.flown}</dd>
					</div>
				</dl>
			{/if}
		</header>
	{:else}
		<header class="panel">
			<h1>No launch is open</h1>
			{#if data.officer}
				<p>Open today’s launch to start taking flight cards.</p>
				{#if form?.message}<p class="notice fail">{form.message}</p>{/if}
				<form method="POST" action="?/open" use:enhance class="open-form">
					<label class="field">Launch name <input name="name" value="Club launch" required /></label>
					<label class="field">Date <input type="date" name="date" value={data.today} required /></label>
					<label class="field">Site <input name="site" value={data.settings.site} /></label>
					<label class="field">
						Waiver ceiling (ft) <input type="number" name="waiverFt" min="0" inputmode="numeric" />
					</label>
					<button class="btn primary big" data-testid="open-launch"><Icon name="play" /> Open launch</button>
				</form>
			{:else}
				<p>An officer needs to open today’s launch. Flyers can still <a href="/print">print blank cards</a>.</p>
			{/if}
		</header>
	{/if}

	<nav class="stations" aria-label="Stations">
		{#each stations as s (s.href)}
			<a class="station" href={s.href}>
				<span class="icon"><Icon name={s.icon} size={34} /></span>
				<span>
					<strong>{s.title}</strong>
					<span>{s.text}</span>
				</span>
				{#if s.officer && !data.officer}<span class="lock">
						<Icon name="lock" size={18} label="Officers only" />
					</span>{/if}
			</a>
		{/each}
	</nav>

	{#if data.activity.length}
		<section>
			<h2 class="section-title">Latest activity</h2>
			<ul class="activity">
				{#each data.activity as a (a.id)}
					<li><span class="mono muted">{time(a.at)}</span> {a.detail}</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	.hero {
		display: flex;
		justify-content: space-between;
		gap: 24px;
		align-items: end;
		flex-wrap: wrap;
		border-bottom: 4px solid var(--line);
		padding-bottom: 20px;
	}
	.hero h1 {
		font-size: clamp(2rem, 4vw, 3rem);
		margin: 0;
	}
	.hero p {
		margin: 4px 0 0;
		font-weight: 700;
	}
	.eyebrow {
		text-transform: uppercase;
		letter-spacing: 0.1em;
		font-size: 0.8rem;
		font-weight: 900;
		color: var(--accent);
	}
	.counts {
		display: grid;
		grid-template-columns: repeat(4, auto);
		gap: 0;
		margin: 0;
		border: 3px solid var(--line);
		border-radius: 14px;
		overflow: hidden;
	}
	.counts div {
		padding: 10px 18px;
		border-right: 3px solid var(--line);
	}
	.counts div:last-child {
		border-right: 0;
	}
	.counts dt {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		font-weight: 800;
		color: var(--muted);
	}
	.counts dd {
		margin: 0;
		font-size: 2.2rem;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}
	@media (max-width: 640px) {
		.counts {
			grid-template-columns: repeat(2, 1fr);
		}
		.counts div:nth-child(2) {
			border-right: 0;
		}
		.counts div:nth-child(-n + 2) {
			border-bottom: 3px solid var(--line);
		}
	}
	.open-form {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 14px;
		align-items: end;
	}
	.stations {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
		gap: 16px;
	}
	.station {
		display: flex;
		gap: 14px;
		align-items: flex-start;
		padding: 18px;
		border: 3px solid var(--line);
		border-radius: 16px;
		text-decoration: none;
		background: var(--panel);
		box-shadow: var(--shadow);
		position: relative;
		transition: transform 80ms ease;
	}
	.station:hover {
		transform: translate(-2px, -2px);
	}
	.station strong {
		display: block;
		font-size: 1.25rem;
		font-weight: 900;
	}
	.station span span {
		font-weight: 600;
		color: var(--muted);
	}
	.icon {
		display: grid;
		place-items: center;
		width: 56px;
		height: 56px;
		border-radius: 14px;
		background: var(--accent);
		color: var(--accent-ink);
		flex: none;
	}
	.lock {
		position: absolute;
		top: 12px;
		right: 12px;
	}
	.activity {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 6px;
		font-weight: 600;
	}
</style>
