import { publish } from './events';
import { getSettings, purgeDue } from './repo';

let timer: ReturnType<typeof setInterval> | null = null;

/** Purge personal data that has passed the club's retention period. */
export function runRetention(at = new Date()): number[] {
	const purged = purgeDue(getSettings().retentionDays, at);
	if (purged.length) {
		console.info(`[padcall] purged personal data from launch ${purged.join(', ')}`);
		publish('launch');
	}
	return purged;
}

export function startScheduler(intervalMs = 60 * 60_000): void {
	if (timer) return;
	try {
		runRetention();
	} catch (e) {
		console.error('[padcall] retention purge failed', e);
	}
	timer = setInterval(() => {
		try {
			runRetention();
		} catch (e) {
			console.error('[padcall] retention purge failed', e);
		}
	}, intervalMs);
	timer.unref?.();
}
