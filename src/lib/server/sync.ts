import { BUILD } from '#lib/build.ts';
import { computeStats, type FlightRow, type LaunchStats } from '#lib/stats.ts';
import type { ClubSettings, Launch } from '#lib/types.ts';

/**
 * Anonymous launch statistics for the club website. Never contains names,
 * membership numbers, rocket names, notes or signatures, even before the
 * retention purge has run. Documented in docs/sync-api.md.
 */
export interface SyncPayload {
	schema: 'padcall.launch-stats/v1';
	generatedAt: string;
	app: { name: 'padcall'; version: string; build: string };
	club: { name: string; site: string };
	launch: { id: number; name: string; site: string; date: string; openedAt: string; closedAt: string | null };
	stats: LaunchStats;
	flights: {
		motorClass: string;
		totalImpulse: number;
		impulseExact: boolean;
		motorCount: number;
		stages: number;
		massG: number | null;
		recovery: string;
		kit: string | null;
		pad: string | null;
		launchedAt: string | null;
		outcome: string | null;
		certAttempt: number;
		certResult: string | null;
		junior: boolean;
		firstFlight: boolean;
	}[];
}

export function buildSyncPayload(launch: Launch, settings: ClubSettings, rows: FlightRow[]): SyncPayload {
	return {
		schema: 'padcall.launch-stats/v1',
		generatedAt: new Date().toISOString(),
		app: { name: 'padcall', version: BUILD.version, build: BUILD.number },
		club: { name: settings.clubName, site: settings.site },
		launch: {
			id: launch.id,
			name: launch.name,
			site: launch.site,
			date: launch.date,
			openedAt: launch.openedAt,
			closedAt: launch.closedAt
		},
		stats: computeStats(rows),
		flights: rows
			.filter((r) => r.status === 'flown')
			.map((r) => ({
				motorClass: r.motorClass,
				totalImpulse: Math.round(r.totalImpulse * 100) / 100,
				impulseExact: r.impulseExact,
				motorCount: r.motorCount,
				stages: r.stages,
				massG: r.massG == null ? null : Math.round(r.massG),
				recovery: r.recovery,
				kit: r.kit,
				pad: r.padLabel,
				launchedAt: r.launchedAt,
				outcome: r.outcome,
				certAttempt: r.certAttempt,
				certResult: r.certResult,
				junior: r.junior,
				firstFlight: r.firstFlight
			}))
	};
}

export interface SyncResult {
	ok: boolean;
	status: number | null;
	message: string;
}

/** POST the payload to the club website. Fails soft: the field is often offline. */
export async function pushStats(
	url: string,
	token: string | null,
	payload: SyncPayload,
	fetchImpl: typeof fetch = fetch
): Promise<SyncResult> {
	let target: URL;
	try {
		target = new URL(url);
		if (target.protocol !== 'https:' && target.protocol !== 'http:') throw new Error('protocol');
	} catch {
		return { ok: false, status: null, message: 'The sync address is not a valid http(s) URL.' };
	}
	try {
		const res = await fetchImpl(target, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'user-agent': `Padcall/${BUILD.version}`,
				...(token ? { authorization: `Bearer ${token}` } : {})
			},
			body: JSON.stringify(payload),
			signal: AbortSignal.timeout(15_000)
		});
		if (res.ok) return { ok: true, status: res.status, message: `Sent ${payload.flights.length} flights.` };
		return { ok: false, status: res.status, message: `The club website answered ${res.status} ${res.statusText}.` };
	} catch (e) {
		const reason = e instanceof Error && e.name === 'TimeoutError' ? 'timed out' : 'could not be reached';
		return { ok: false, status: null, message: `The club website ${reason}. Try again when this computer is online.` };
	}
}
