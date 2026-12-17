<script lang="ts">
	import { onMount } from 'svelte';
	import { LIMITS, emptyCard, sanitizeCard, validateCard, type CardErrors } from '#lib/card.ts';
	import { CERT_LABELS, LAUNCHERS, ORGS, RECOVERY, type CardInput, type CertLevel, type Units } from '#lib/types.ts';
	import {
		diameterFromDisplay,
		diameterToDisplay,
		lengthFromDisplay,
		lengthToDisplay,
		massFromDisplay,
		massToDisplay,
		unitLabels
	} from '#lib/units.ts';
	import Icon from './Icon.svelte';
	import SafetyPanel from './SafetyPanel.svelte';

	let {
		card = $bindable(),
		units,
		errors = {},
		draftKey = null,
		showErrors = false
	}: {
		card: CardInput;
		units: Units;
		errors?: CardErrors;
		/** Save a draft in this browser under this key, so a dropped connection loses nothing. */
		draftKey?: string | null;
		showErrors?: boolean;
	} = $props();

	const labels = $derived(unitLabels(units));
	const local = $derived(validateCard(card));
	const shown = $derived<CardErrors>({ ...(showErrors ? local : {}), ...errors });
	let restored = $state(false);

	onMount(() => {
		if (!draftKey) return;
		try {
			const saved = localStorage.getItem(draftKey);
			if (saved && JSON.stringify(card) === JSON.stringify(emptyCard())) {
				card = sanitizeCard(JSON.parse(saved));
				if (card.motors.length === 0) card.motors = [{ designation: '', count: 1, impulse: null }];
				restored = true;
			}
		} catch {
			/* ignore a broken draft */
		}
	});

	$effect(() => {
		if (!draftKey) return;
		const snapshot = JSON.stringify(card);
		try {
			localStorage.setItem(draftKey, snapshot);
		} catch {
			/* storage full or private mode */
		}
	});

	function num(e: Event): number | null {
		const v = (e.currentTarget as HTMLInputElement).value;
		return v === '' ? null : Number(v);
	}

	function addMotor() {
		if (card.motors.length < LIMITS.motors) card.motors.push({ designation: '', count: 1, impulse: null });
	}

	function removeMotor(i: number) {
		card.motors.splice(i, 1);
		if (card.motors.length === 0) addMotor();
	}

	function clearDraft() {
		card = emptyCard();
		restored = false;
		if (draftKey) localStorage.removeItem(draftKey);
	}

	const json = $derived(JSON.stringify({ ...card, motors: card.motors.filter((m) => m.designation.trim()) }));
</script>

<input type="hidden" name="card" value={json} />

{#if restored}
	<div class="notice info row spread" role="status">
		<span>Restored the card you were filling in on this device.</span>
		<button type="button" class="btn small ghost" onclick={clearDraft}>Start over</button>
	</div>
{/if}

<div class="layout">
	<div class="stack form" style="--gap: 22px">
		<fieldset class="panel">
			<legend class="section-title">Flyer</legend>
			<div class="grid fields">
				<label class="field wide">
					Name
					<input
						name="flyerName"
						autocomplete="name"
						maxlength={LIMITS.name}
						bind:value={card.flyerName}
						aria-invalid={shown.flyerName ? 'true' : undefined}
						required
					/>
					{#if shown.flyerName}<span class="error-text">{shown.flyerName}</span>{/if}
				</label>
				<label class="field">
					Organization
					<select bind:value={card.flyerOrg}>
						{#each ORGS as org (org.value)}<option value={org.value}>{org.label}</option>{/each}
					</select>
				</label>
				<label class="field">
					Member number
					<input
						inputmode="numeric"
						maxlength={LIMITS.memberNo}
						bind:value={card.memberNo}
						aria-invalid={shown.memberNo ? 'true' : undefined}
					/>
					{#if shown.memberNo}<span class="error-text">{shown.memberNo}</span>{/if}
				</label>
				<div class="field wide">
					<span id="cert-label">Certification held</span>
					<div class="segmented" role="radiogroup" aria-labelledby="cert-label">
						{#each [0, 1, 2, 3] as level (level)}
							<label>
								<input type="radio" name="certLevel" value={level} bind:group={card.certLevel} />
								{level === 0 ? 'None' : `L${level}`}
							</label>
						{/each}
					</div>
					{#if shown.certLevel}<span class="error-text">{shown.certLevel}</span>{/if}
				</div>
				<label class="check wide">
					<input type="checkbox" bind:checked={card.junior} />
					<span>Flyer is under 18 <small>Juniors may fly high power only under the junior HPR program.</small></span>
				</label>
			</div>
		</fieldset>

		<fieldset class="panel">
			<legend class="section-title">Rocket</legend>
			<div class="grid fields">
				<label class="field">
					Rocket name
					<input
						name="rocketName"
						maxlength={LIMITS.rocketName}
						bind:value={card.rocketName}
						aria-invalid={shown.rocketName ? 'true' : undefined}
						required
					/>
					{#if shown.rocketName}<span class="error-text">{shown.rocketName}</span>{/if}
				</label>
				<label class="field">
					<span>Kit or manufacturer <span class="hint">Or “scratch built”</span></span>
					<input maxlength={LIMITS.kit} bind:value={card.kit} />
				</label>
				<label class="field">
					Colors
					<input maxlength={LIMITS.color} bind:value={card.color} />
				</label>
				<div class="grid triple">
					<label class="field">
						Length ({labels.length})
						<input
							type="number"
							inputmode="decimal"
							min="0"
							step="any"
							value={lengthToDisplay(card.lengthMm, units)}
							oninput={(e) => (card.lengthMm = lengthFromDisplay(num(e), units))}
						/>
					</label>
					<label class="field">
						Diameter ({labels.diameter})
						<input
							type="number"
							inputmode="decimal"
							min="0"
							step="any"
							value={diameterToDisplay(card.diameterMm, units)}
							oninput={(e) => (card.diameterMm = diameterFromDisplay(num(e), units))}
						/>
					</label>
					<label class="field">
						Liftoff mass ({labels.mass})
						<input
							name="mass"
							type="number"
							inputmode="decimal"
							min="0"
							step="any"
							value={massToDisplay(card.massG, units)}
							oninput={(e) => (card.massG = massFromDisplay(num(e), units))}
						/>
					</label>
				</div>
				<label class="field">
					Recovery
					<select bind:value={card.recovery}>
						{#each RECOVERY as r (r.value)}<option value={r.value}>{r.label}</option>{/each}
					</select>
				</label>
				<div class="field wide">
					<span id="launcher-label">Launcher</span>
					<div class="segmented launchers" role="radiogroup" aria-labelledby="launcher-label">
						{#each LAUNCHERS as l (l.value)}
							<label><input type="radio" name="launcher" value={l.value} bind:group={card.launcher} />{l.label}</label>
						{/each}
					</div>
				</div>
			</div>
		</fieldset>

		<fieldset class="panel">
			<legend class="section-title">Motors</legend>
			<div class="stack" style="--gap: 12px">
				{#each card.motors as motor, i (i)}
					<div class="motor">
						<label class="field designation">
							Motor {card.motors.length > 1 ? i + 1 : ''}
							<input
								name="motor-{i}"
								class="mono"
								placeholder="H128W-14A"
								autocapitalize="characters"
								autocomplete="off"
								spellcheck="false"
								maxlength="24"
								value={motor.designation}
								oninput={(e) => (motor.designation = e.currentTarget.value.toUpperCase())}
								aria-invalid={shown.motor && motor.designation ? 'true' : undefined}
							/>
						</label>
						<label class="field count">
							How many
							<input type="number" inputmode="numeric" min="1" max={LIMITS.motorCount} bind:value={motor.count} />
						</label>
						<label class="field impulse">
							<span>N·s each <span class="hint">optional</span></span>
							<input
								type="number"
								inputmode="decimal"
								min="0"
								step="any"
								value={motor.impulse ?? ''}
								oninput={(e) => (motor.impulse = num(e))}
							/>
						</label>
						<button
							type="button"
							class="btn small ghost remove"
							onclick={() => removeMotor(i)}
							aria-label="Remove motor {i + 1}"
						>
							<Icon name="trash" size={18} />
						</button>
					</div>
				{/each}
				{#if shown.motors}<span class="error-text">{shown.motors}</span>{/if}
				{#if shown.motor}<span class="error-text">{shown.motor}</span>{/if}
				<div class="row">
					<button type="button" class="btn small" onclick={addMotor} disabled={card.motors.length >= LIMITS.motors}>
						Add motor
					</button>
					<div class="field">
						<span id="stages-label" class="sr-only">Stages</span>
						<div class="segmented" role="radiogroup" aria-labelledby="stages-label">
							{#each [1, 2, 3] as n (n)}
								<label>
									<input type="radio" name="stages" value={n} bind:group={card.stages} />{n} stage{n > 1 ? 's' : ''}
								</label>
							{/each}
						</div>
					</div>
				</div>
				<p class="muted small">
					Use the designation printed on the motor, e.g. <code>C6-5</code> or <code>H128W-14A</code>. List each stage on
					its own line; use “how many” for clusters. Without an exact impulse, the class maximum is used.
				</p>
			</div>
		</fieldset>

		<fieldset class="panel">
			<legend class="section-title">This flight</legend>
			<div class="grid fields">
				<label class="check">
					<input type="checkbox" bind:checked={card.firstFlight} />
					<span>First flight <small>Never flown in this configuration.</small></span>
				</label>
				<label class="check">
					<input type="checkbox" bind:checked={card.headsUp} />
					<span>Heads-up flight <small>The LCO will call it so everyone watches.</small></span>
				</label>
				<label class="field">
					Certification attempt
					<select bind:value={card.certAttempt} aria-invalid={shown.certAttempt ? 'true' : undefined}>
						<option value={0}>Not a certification flight</option>
						{#each [1, 2, 3] as level (level)}
							<option value={level as CertLevel}>{CERT_LABELS[level as CertLevel]} attempt</option>
						{/each}
					</select>
					{#if shown.certAttempt}<span class="error-text">{shown.certAttempt}</span>{/if}
				</label>
				<label class="field wide">
					<span>Notes for the RSO and LCO <span class="hint">{card.notes.length}/{LIMITS.notes}</span></span>
					<textarea maxlength={LIMITS.notes} bind:value={card.notes}></textarea>
				</label>
			</div>
		</fieldset>
	</div>

	<aside class="preview">
		<div class="panel sticky">
			<h2 class="section-title">Safety summary</h2>
			<SafetyPanel {card} {units} />
		</div>
	</aside>
</div>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 360px;
		gap: 22px;
		align-items: start;
	}
	@media (max-width: 920px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.preview {
			order: -1;
		}
	}
	.sticky {
		position: sticky;
		top: 140px;
	}
	.fields {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
	}
	.wide {
		grid-column: 1 / -1;
	}
	.triple {
		grid-column: 1 / -1;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 12px;
	}
	@media (max-width: 520px) {
		.triple {
			grid-template-columns: 1fr 1fr;
		}
	}
	.motor {
		display: grid;
		grid-template-columns: minmax(0, 2fr) 90px minmax(0, 1fr) auto;
		gap: 10px;
		align-items: end;
	}
	.motor .designation input {
		font-size: 1.25rem;
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.remove {
		height: 48px;
	}
	@media (max-width: 520px) {
		.motor {
			grid-template-columns: 1fr 80px;
		}
		.impulse {
			grid-column: 1;
		}
	}
	.launchers label {
		flex: 1 1 auto;
		justify-content: center;
	}
</style>
