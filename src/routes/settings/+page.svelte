<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import { buildLabel } from '#lib/build.ts';
	import { MOTOR_CLASSES } from '#lib/motors.ts';
	import { PAD_LAUNCHERS } from '#lib/types.ts';

	let { data, form } = $props();
	const s = $derived(data.settings);
	const current = $derived(data.launches.find((l) => !l.closedAt) ?? null);
	const past = $derived(data.launches.filter((l) => l.closedAt));
	let keepForever = $state(untrack(() => data.settings.retentionDays == null));

	const keep =
		() =>
		async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) =>
			update({ reset: false });
	const date = (iso: string) =>
		new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
	const nextPadLabel = (rackName: string, rackId: number) => {
		const count = data.pads.filter((p) => p.rackId === rackId).length;
		return `${rackName.trim()[0]?.toUpperCase() ?? 'P'}${count + 1}`;
	};
</script>

<div class="stack" style="--gap: 28px">
	<header>
		<h1>Settings</h1>
		<nav class="row small toc" aria-label="Sections">
			<a href="#launch">Launch</a><a href="#club">Club and rules</a><a href="#range">Range layout</a><a href="#pin">
				Officer PIN
			</a><a href="#sync">Club website</a><a href="#about">About</a>
		</nav>
	</header>

	{#if form?.message}<div class="notice fail" role="alert">{form.message}</div>{/if}
	{#if form?.saved}<div class="notice ok" role="status">Saved.</div>{/if}

	<!-- Launch -------------------------------------------------------->
	<section id="launch" class="panel stack">
		<h2>Launch</h2>
		{#if current}
			<div class="row spread">
				<div>
					<strong class="big">{current.name}</strong>
					<p class="muted" style="margin: 0">
						{current.date}{current.site ? ` · ${current.site}` : ''} · {current.cards} card{current.cards === 1
							? ''
							: 's'} · {current.flights} flight{current.flights === 1 ? '' : 's'}
					</p>
				</div>
				<form method="POST" action="?/closeLaunch" use:enhance>
					<button
						class="btn danger"
						onclick={(e) => {
							if (!confirm('Close this launch? Rockets still on pads will be scrubbed.')) e.preventDefault();
						}}
					>
						Close launch
					</button>
				</form>
			</div>
		{:else}
			<form method="POST" action="?/openLaunch" use:enhance class="grid-form">
				<label class="field">Launch name <input name="name" value="Club launch" required /></label>
				<label class="field">Date <input type="date" name="date" value={data.today} required /></label>
				<label class="field">Site <input name="site" value={s.site} /></label>
				<label class="field">
					Waiver ceiling (ft) <input type="number" name="waiverFt" min="0" inputmode="numeric" />
				</label>
				<button class="btn primary"><Icon name="play" /> Open launch</button>
			</form>
		{/if}

		{#if past.length}
			<table class="data">
				<thead><tr><th>Past launches</th><th class="num">Flights</th><th>Personal data</th><th></th></tr></thead>
				<tbody>
					{#each past as l (l.id)}
						<tr>
							<td><strong>{l.name}</strong><br /><span class="small muted">{l.date}</span></td>
							<td class="num">{l.flights}</td>
							<td>
								{#if l.purgedAt}<span class="pill ok">Purged {date(l.purgedAt)}</span>
								{:else}<span class="pill warn">Held</span>{/if}
							</td>
							<td class="actions">
								<a class="btn small ghost" href="/stats?launch={l.id}">Stats</a>
								{#if !l.purgedAt}
									{#if !current}
										<form method="POST" action="?/reopenLaunch" use:enhance>
											<input type="hidden" name="id" value={l.id} />
											<button class="btn small ghost">Reopen</button>
										</form>
									{/if}
									<form method="POST" action="?/purgeLaunch" use:enhance class="row" style="--gap: 6px">
										<input type="hidden" name="id" value={l.id} />
										<label class="check small"><input type="checkbox" name="confirm" /> Sure</label>
										<button class="btn small danger">Purge now</button>
									</form>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>

	<!-- Club ------------------------------------------------------------>
	<section id="club" class="panel">
		<h2>Club and rules</h2>
		<form method="POST" action="?/club" use:enhance={keep} class="stack" style="--gap: 18px">
			<div class="grid-form">
				<label class="field">Club name <input name="clubName" value={s.clubName} required maxlength="80" /></label>
				<label class="field">Launch site <input name="site" value={s.site} maxlength="80" /></label>
				<label class="field">
					<span>Field address <span class="hint">Printed in every card’s QR code</span></span>
					<input name="fieldUrl" value={s.fieldUrl} inputmode="url" />
				</label>
				<div class="field">
					<span id="units">Units</span>
					<div class="segmented" role="radiogroup" aria-labelledby="units">
						<label>
							<input type="radio" name="units" value="imperial" checked={s.units === 'imperial'} /> Inches, ounces, feet
						</label>
						<label><input type="radio" name="units" value="metric" checked={s.units === 'metric'} /> Metric</label>
					</div>
				</div>
			</div>

			<fieldset class="stack" style="--gap: 10px">
				<legend class="section-title">Privacy</legend>
				<div class="row">
					<label class="field" style="max-width: 260px">
						Purge personal data after (days)
						<input
							type="number"
							name="retentionDays"
							min="0"
							max="3650"
							value={s.retentionDays ?? 30}
							disabled={keepForever}
						/>
					</label>
					<label class="check">
						<input type="checkbox" name="keepForever" bind:checked={keepForever} /> Keep personal data until purged by hand
					</label>
				</div>
				<p class="small muted">
					Counted from when a launch closes. 0 purges as soon as the launch closes. Flight statistics are always kept;
					names, membership numbers, rocket names, notes and signatures are removed.
				</p>
			</fieldset>

			<fieldset class="stack" style="--gap: 10px">
				<legend class="section-title">Pads</legend>
				<div class="row">
					<label class="field" style="max-width: 260px">
						Away cell from class
						<select name="awayCellMinClass" value={s.awayCellMinClass}>
							{#each MOTOR_CLASSES.slice(7) as c (c)}<option value={c}>{c} and up</option>{/each}
						</select>
					</label>
					<label class="check">
						<input type="checkbox" name="complexToAwayCell" checked={s.complexToAwayCell} /> Clusters and staged flights use
						the away cell
					</label>
				</div>
			</fieldset>

			<fieldset class="stack" style="--gap: 10px">
				<legend class="section-title">Stations</legend>
				<label class="check">
					<input type="checkbox" name="requireSignature" checked={s.requireSignature} /> RSO must sign each card on the tablet
				</label>
				<label class="field" style="max-width: 320px">
					Speech speed for PA calls
					<input type="range" name="speechRate" min="0.6" max="1.5" step="0.05" value={s.speechRate} />
				</label>
			</fieldset>

			<div><button class="btn primary">Save club settings</button></div>
		</form>
	</section>

	<!-- Range ----------------------------------------------------------->
	<section id="range" class="panel stack">
		<h2>Range layout</h2>
		<p class="muted">
			Distances are from the flight line in feet. The pad board only suggests pads far enough out for each flight under
			the NAR safety code tables.
		</p>
		{#each data.racks as rack (rack.id)}
			<div class="rack">
				<form method="POST" action="?/saveRack" use:enhance={keep} class="rack-head">
					<input type="hidden" name="id" value={rack.id} />
					<label class="field">Rack <input name="name" value={rack.name} required /></label>
					<label class="field">
						Distance (ft) <input type="number" name="distanceFt" min="1" value={rack.distanceFt} required />
					</label>
					<label class="field">Order <input type="number" name="sort" value={rack.sort} /></label>
					<label class="check"><input type="checkbox" name="awayCell" checked={rack.awayCell} /> Away cell</label>
					<button class="btn small">Save rack</button>
					<button class="btn small ghost" formaction="?/deleteRack" aria-label="Delete rack {rack.name}">
						<Icon name="trash" size={18} />
					</button>
				</form>
				<div class="pads">
					<div class="pad-row head" aria-hidden="true">
						<span>Pad</span><span>Launcher</span><span>Up to</span><span>On</span><span>Order</span><span></span>
					</div>
					{#each data.pads.filter((p) => p.rackId === rack.id) as pad (pad.id)}
						<form method="POST" action="?/savePad" use:enhance={keep} class="pad-row">
							<input type="hidden" name="id" value={pad.id} />
							<input type="hidden" name="rackId" value={rack.id} />
							<input name="label" value={pad.label} aria-label="Pad label" class="mono" maxlength="8" />
							<select name="launcher" value={pad.launcher} aria-label="Launcher">
								{#each PAD_LAUNCHERS as l (l.value)}<option value={l.value}>{l.label}</option>{/each}
							</select>
							<select name="maxClass" value={pad.maxClass} aria-label="Largest class">
								{#each MOTOR_CLASSES.slice(2) as c (c)}<option value={c}>{c}</option>{/each}
							</select>
							<label class="check">
								<input type="checkbox" name="enabled" checked={pad.enabled} /><span class="sr-only">In service</span>
							</label>
							<input type="number" name="sort" value={pad.sort} aria-label="Order" />
							<span class="row" style="--gap: 6px; flex-wrap: nowrap">
								<button class="btn small">Save</button>
								<button class="btn small ghost" formaction="?/deletePad" aria-label="Delete pad {pad.label}">
									<Icon name="trash" size={18} />
								</button>
							</span>
						</form>
					{/each}
					<form method="POST" action="?/savePad" use:enhance class="pad-row add">
						<input type="hidden" name="rackId" value={rack.id} />
						<input
							name="label"
							value={nextPadLabel(rack.name, rack.id)}
							aria-label="New pad label"
							class="mono"
							maxlength="8"
						/>
						<select name="launcher" aria-label="Launcher">
							{#each PAD_LAUNCHERS as l (l.value)}<option value={l.value}>{l.label}</option>{/each}
						</select>
						<select name="maxClass" aria-label="Largest class" value="G">
							{#each MOTOR_CLASSES.slice(2) as c (c)}<option value={c}>{c}</option>{/each}
						</select>
						<label class="check">
							<input type="checkbox" name="enabled" checked /><span class="sr-only">In service</span>
						</label>
						<input
							type="number"
							name="sort"
							value={data.pads.filter((p) => p.rackId === rack.id).length}
							aria-label="Order"
						/>
						<button class="btn small">Add pad</button>
					</form>
				</div>
			</div>
		{/each}
		<form method="POST" action="?/saveRack" use:enhance class="rack-head add">
			<label class="field">New rack <input name="name" placeholder="E · Away cell 2" required /></label>
			<label class="field">Distance (ft) <input type="number" name="distanceFt" min="1" value="100" required /></label>
			<input type="hidden" name="sort" value={data.racks.length} />
			<label class="check"><input type="checkbox" name="awayCell" /> Away cell</label>
			<button class="btn">Add rack</button>
		</form>
	</section>

	<!-- PIN ------------------------------------------------------------->
	<section id="pin" class="panel stack">
		<h2>Officer PIN</h2>
		{#if data.pinSet}
			<p>Officer pages need the PIN. Changing it signs out every other device.</p>
		{:else}
			<p class="notice warn">
				No PIN is set, so anyone on the field network can use the RSO table, pad board and settings. Set one before the
				launch.
			</p>
		{/if}
		<form method="POST" action="?/pin" use:enhance class="row" style="align-items: end">
			<label class="field">
				New PIN <input
					name="pin"
					type="password"
					inputmode="numeric"
					pattern="[0-9]*"
					minlength="4"
					maxlength="12"
					autocomplete="new-password"
					required
				/>
			</label>
			<label class="field">
				Repeat PIN <input
					name="confirm"
					type="password"
					inputmode="numeric"
					pattern="[0-9]*"
					minlength="4"
					maxlength="12"
					autocomplete="new-password"
					required
				/>
			</label>
			<button class="btn primary">{data.pinSet ? 'Change PIN' : 'Set PIN'}</button>
		</form>
		{#if data.pinSet}
			<form method="POST" action="?/pin" use:enhance>
				<input type="hidden" name="remove" value="1" />
				<button
					class="btn small ghost"
					onclick={(e) => {
						if (!confirm('Remove the PIN? Officer pages will be open to everyone on the network.')) e.preventDefault();
					}}
				>
					Remove PIN
				</button>
			</form>
		{/if}
	</section>

	<!-- Sync ------------------------------------------------------------>
	<section id="sync" class="panel stack">
		<h2>Club website sync</h2>
		<p>
			After the launch, send anonymous flight statistics to your club website. No names, membership numbers, rocket
			names or signatures are ever sent. The format is documented in <code>docs/sync-api.md</code>.
		</p>
		<form method="POST" action="?/sync" use:enhance={keep} class="grid-form">
			<label class="field">
				Endpoint URL <input
					name="syncUrl"
					type="url"
					value={s.syncUrl}
					placeholder="https://club.example/api/padcall"
				/>
			</label>
			<label class="field">
				<span>
					Access token <span class="hint">
						{data.syncTokenSet ? 'A token is saved. Leave blank to keep it.' : 'Sent as a Bearer token.'}
					</span>
				</span>
				<input name="syncToken" type="password" autocomplete="off" />
			</label>
			{#if data.syncTokenSet}<label class="check">
					<input type="checkbox" name="clearToken" /> Remove saved token
				</label>{/if}
			<button class="btn primary">Save</button>
		</form>
	</section>

	<!-- About ----------------------------------------------------------->
	<section id="about" class="panel">
		<h2>About this field computer</h2>
		<dl class="about">
			<div>
				<dt>Version</dt>
				<dd>{buildLabel(data.build)}</dd>
			</div>
			<div>
				<dt>Built</dt>
				<dd>{data.build.date ? new Date(data.build.date).toLocaleString() : '—'}</dd>
			</div>
			<div>
				<dt>Database</dt>
				<dd class="mono">{data.dbPath}</dd>
			</div>
			<div>
				<dt>Health check</dt>
				<dd><a href="/api/health">/api/health</a></dd>
			</div>
		</dl>
	</section>
</div>

<style>
	.toc {
		gap: 14px;
		font-weight: 700;
	}
	.big {
		font-size: 1.3rem;
	}
	.grid-form {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
		gap: 14px;
		align-items: end;
	}
	.actions {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	.actions form {
		margin: 0;
	}
	.rack {
		border: 2px solid var(--line);
		border-radius: 12px;
		padding: 14px;
		display: grid;
		gap: 10px;
	}
	.rack-head {
		display: grid;
		grid-template-columns: minmax(160px, 2fr) 130px 90px auto auto auto;
		gap: 10px;
		align-items: end;
	}
	.rack-head.add {
		grid-template-columns: minmax(160px, 2fr) 130px auto auto;
	}
	@media (max-width: 760px) {
		.rack-head,
		.rack-head.add {
			grid-template-columns: 1fr 1fr;
		}
	}
	.pads {
		display: grid;
		gap: 6px;
	}
	.pad-row.head {
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
		border-bottom: 2px solid var(--line);
		padding-bottom: 4px;
	}
	.pad-row.add {
		border-top: 2px dashed var(--line-soft);
		padding-top: 8px;
	}
	.pad-row {
		display: grid;
		grid-template-columns: 90px minmax(150px, 1fr) 80px 60px 80px 130px;
		gap: 8px;
		align-items: center;
	}
	.pad-row input,
	.pad-row select {
		min-height: 42px;
		padding: 4px 8px;
	}
	@media (max-width: 760px) {
		.pad-row {
			grid-template-columns: 1fr 1fr;
		}
		.pad-row.head {
			display: none;
		}
	}
	.about {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 12px;
		margin: 0;
	}
	.about dt {
		font-size: 0.75rem;
		text-transform: uppercase;
		font-weight: 800;
		color: var(--muted);
	}
	.about dd {
		margin: 0;
		font-weight: 700;
		word-break: break-all;
	}
</style>
