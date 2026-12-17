<script lang="ts">
	import type { BoardCard } from '#lib/board.ts';
	import { launcherShort, type Pad, type Rack, type Units } from '#lib/types.ts';
	import { formatDistance } from '#lib/units.ts';
	import ClassBadge from './ClassBadge.svelte';
	import Icon from './Icon.svelte';

	let {
		racks,
		pads,
		onPads,
		units,
		eligible = null,
		rejections = {},
		selectedPadId = null,
		onpad,
		big = false
	}: {
		racks: Rack[];
		pads: Pad[];
		onPads: BoardCard[];
		units: Units;
		/** Pad ids that can take the flight being placed, best first. */
		eligible?: number[] | null;
		rejections?: Record<number, string>;
		selectedPadId?: number | null;
		onpad?: (pad: Pad, occupant: BoardCard | null) => void;
		big?: boolean;
	} = $props();

	const byPad = $derived(new Map(onPads.map((c) => [c.padId, c])));
	const rank = $derived(new Map((eligible ?? []).map((id, i) => [id, i])));
	const placing = $derived(eligible !== null);
</script>

<div class="board" class:big>
	{#each racks as rack (rack.id)}
		{@const rackPads = pads.filter((p) => p.rackId === rack.id)}
		<section class="rack" aria-label={rack.name}>
			<header>
				<h3>{rack.name}</h3>
				<span class="meta">
					{formatDistance(rack.distanceFt, units)}
					{#if rack.awayCell}<span class="pill solid">Away cell</span>{/if}
				</span>
			</header>
			<div class="pads">
				{#each rackPads as pad (pad.id)}
					{@const occupant = byPad.get(pad.id) ?? null}
					{@const r = rank.get(pad.id)}
					{@const canPlace = placing && r !== undefined}
					<button
						type="button"
						class="pad"
						class:occupied={occupant}
						class:off={!pad.enabled}
						class:called={occupant?.calledAt}
						class:eligible={canPlace}
						class:best={canPlace && r === 0}
						class:dim={placing && !canPlace}
						class:selected={selectedPadId === pad.id}
						disabled={!onpad || (placing && !canPlace) || (!placing && !occupant)}
						title={placing && !canPlace ? rejections[pad.id] : undefined}
						onclick={() => onpad?.(pad, occupant)}
						data-pad={pad.label}
						data-testid="pad-{pad.label}"
					>
						<span class="top">
							<span class="label">{pad.label}</span>
							{#if occupant}
								<ClassBadge motorClass={occupant.motorClass} size="sm" />
							{:else}
								<span class="spec">{launcherShort(pad.launcher)} · ≤{pad.maxClass}</span>
							{/if}
						</span>
						{#if !pad.enabled}
							<span class="state">Out of service</span>
						{:else if occupant}
							<span class="rocket">{occupant.rocketName}</span>
							<span class="flyer">{occupant.flyerName}</span>
							<span class="tags">
								{#if occupant.headsUp}<span class="tag warn">Heads-up</span>{/if}
								{#if occupant.calledAt}<span class="tag"><Icon name="speaker" size={14} /> Called</span>{/if}
								{#if occupant.misfires}<span class="tag fail">Misfire ×{occupant.misfires}</span>{/if}
							</span>
						{:else if canPlace}
							<span class="state place">{r === 0 ? '★ Best fit' : 'Place here'}</span>
						{:else if placing}
							<span class="state reason">{rejections[pad.id] ?? ''}</span>
						{:else}
							<span class="state empty">Empty</span>
						{/if}
					</button>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.board {
		display: grid;
		gap: 16px;
	}
	.rack {
		border: 3px solid var(--line);
		border-radius: 14px;
		padding: 12px;
		background: var(--panel);
	}
	.rack header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 10px;
		margin-bottom: 10px;
	}
	.rack h3 {
		margin: 0;
		font-size: 1.05rem;
	}
	.meta {
		display: flex;
		gap: 8px;
		align-items: center;
		font-weight: 800;
		color: var(--muted);
	}
	.pads {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 10px;
	}
	.big .pads {
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
	}
	.pad {
		font: inherit;
		color: var(--ink);
		text-align: left;
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-height: 116px;
		padding: 10px;
		border: 3px solid var(--line-soft);
		border-radius: 12px;
		background: var(--bg);
		cursor: pointer;
		position: relative;
	}
	.pad:disabled {
		cursor: default;
	}
	.pad.occupied {
		border-color: var(--line);
		background: var(--panel);
		box-shadow: inset 0 0 0 1px var(--line);
	}
	.pad.called {
		box-shadow: inset 0 -8px 0 var(--accent);
	}
	.pad.off {
		background: repeating-linear-gradient(-45deg, var(--bg), var(--bg) 8px, var(--bg-2) 8px, var(--bg-2) 16px);
		color: var(--muted);
	}
	.pad.eligible {
		border-color: var(--ink);
		border-style: dashed;
	}
	.pad.best {
		border-style: solid;
		border-color: var(--accent);
		box-shadow: 0 0 0 3px var(--accent);
	}
	.pad.dim {
		opacity: 0.4;
	}
	.pad.selected {
		outline: 5px solid var(--focus);
		outline-offset: 2px;
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 6px;
	}
	.label {
		font-size: 1.6rem;
		font-weight: 900;
		letter-spacing: -0.02em;
		line-height: 1;
	}
	.big .label {
		font-size: 2.2rem;
	}
	.spec {
		font-size: 0.72rem;
		font-weight: 700;
		color: var(--muted);
		text-align: right;
	}
	.rocket {
		font-weight: 900;
		font-size: 1rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.big .rocket {
		font-size: 1.3rem;
	}
	.flyer {
		font-weight: 600;
		font-size: 0.85rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tags {
		display: flex;
		gap: 4px;
		flex-wrap: wrap;
		margin-top: auto;
	}
	.tag {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font-size: 0.7rem;
		font-weight: 900;
		text-transform: uppercase;
		padding: 1px 6px;
		border: 2px solid currentColor;
		border-radius: 6px;
	}
	.tag.warn {
		color: var(--warn);
		background: var(--warn-bg);
	}
	.tag.fail {
		color: var(--fail);
		background: var(--fail-bg);
	}
	.state {
		margin-top: auto;
		font-weight: 800;
		font-size: 0.85rem;
	}
	.state.empty {
		color: var(--muted);
	}
	.state.place {
		color: var(--accent);
		font-size: 1rem;
	}
	.state.reason {
		font-size: 0.72rem;
		font-weight: 600;
	}
</style>
