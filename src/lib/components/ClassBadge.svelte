<script lang="ts">
	import { classIndex, type MotorClass } from '#lib/motors.ts';

	let { motorClass, size = 'md' }: { motorClass: MotorClass; size?: 'sm' | 'md' | 'lg' } = $props();

	const tier = $derived(
		classIndex(motorClass) <= classIndex('G')
			? 'model'
			: classIndex(motorClass) <= classIndex('I')
				? 'l1'
				: classIndex(motorClass) <= classIndex('L')
					? 'l2'
					: 'l3'
	);
	const title = $derived(tier === 'model' ? 'Model rocket motor' : `Level ${tier.slice(1)} high power motor`);
</script>

<span class="badge {size} {tier}" {title} aria-label="{motorClass} motor class">{motorClass}</span>

<style>
	.badge {
		display: inline-grid;
		place-items: center;
		font-weight: 900;
		border: 3px solid var(--line);
		border-radius: 10px;
		background: var(--panel);
		color: var(--ink);
		font-variant-numeric: tabular-nums;
		line-height: 1;
		flex: none;
	}
	.sm {
		min-width: 34px;
		height: 30px;
		font-size: 0.9rem;
		padding: 0 4px;
		border-width: 2px;
		border-radius: 8px;
	}
	.md {
		min-width: 48px;
		height: 44px;
		font-size: 1.3rem;
		padding: 0 6px;
	}
	.lg {
		min-width: 92px;
		height: 84px;
		font-size: 2.8rem;
		padding: 0 10px;
		border-width: 4px;
		border-radius: 16px;
	}
	/* Tiers: the higher the power, the heavier the mark. */
	.l1 {
		box-shadow: inset 0 -6px 0 var(--accent);
	}
	.l2 {
		background: var(--ink);
		color: var(--bg);
	}
	.l3 {
		background: var(--accent);
		color: var(--accent-ink);
	}
</style>
