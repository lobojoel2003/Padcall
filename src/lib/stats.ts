import { CLASS_MAX_IMPULSE, MOTOR_CLASSES, classIndex, type MotorClass } from './motors';
import type { CardStatus, CertLevel, Outcome } from './types';

/** The anonymous part of a card that survives the personal-data purge. */
export interface FlightRow {
	status: CardStatus;
	motorClass: MotorClass;
	totalImpulse: number;
	impulseExact: boolean;
	motorCount: number;
	stages: number;
	massG: number | null;
	recovery: string;
	kit: string | null;
	padLabel: string | null;
	launchedAt: string | null;
	outcome: Outcome | null;
	misfires: number;
	certAttempt: CertLevel;
	certResult: 'pass' | 'fail' | null;
	junior: boolean;
	firstFlight: boolean;
	flyerKey: string | null;
	rejected: boolean;
}

export interface LaunchStats {
	cards: number;
	flights: number;
	flyers: number;
	juniorFlights: number;
	rejections: number;
	misfires: number;
	firstFlights: number;
	/** Sum of installed impulse of flown flights, N·s. */
	impulse: number;
	impulseExact: boolean;
	highPowerFlights: number;
	byClass: { motorClass: MotorClass; flights: number }[];
	byOutcome: Record<Outcome, number>;
	byHour: { hour: number; flights: number }[];
	busiestPad: { label: string; flights: number } | null;
	topKits: { kit: string; flights: number }[];
	certs: { level: CertLevel; attempts: number; passes: number }[];
	biggest: { motorClass: MotorClass; impulse: number } | null;
}

export function computeStats(rows: FlightRow[]): LaunchStats {
	const flown = rows.filter((r) => r.status === 'flown');
	const byClass = new Map<MotorClass, number>();
	const byOutcome: Record<Outcome, number> = { nominal: 0, 'recovery-issue': 0, unstable: 0, cato: 0, lost: 0 };
	const byHour = new Map<number, number>();
	const byPad = new Map<string, number>();
	const byKit = new Map<string, { kit: string; flights: number }>();
	const flyers = new Set<string>();
	const certs = new Map<CertLevel, { attempts: number; passes: number }>();
	let impulse = 0;
	let exact = true;
	let biggest: LaunchStats['biggest'] = null;

	for (const r of flown) {
		byClass.set(r.motorClass, (byClass.get(r.motorClass) ?? 0) + 1);
		if (r.outcome) byOutcome[r.outcome]++;
		impulse += r.totalImpulse;
		exact &&= r.impulseExact;
		if (r.launchedAt) {
			const h = new Date(r.launchedAt).getHours();
			byHour.set(h, (byHour.get(h) ?? 0) + 1);
		}
		if (r.padLabel) byPad.set(r.padLabel, (byPad.get(r.padLabel) ?? 0) + 1);
		if (r.kit) {
			const key = r.kit.toLowerCase();
			const entry = byKit.get(key) ?? { kit: r.kit, flights: 0 };
			entry.flights++;
			byKit.set(key, entry);
		}
		if (r.flyerKey) flyers.add(r.flyerKey);
		if (r.certAttempt > 0) {
			const c = certs.get(r.certAttempt) ?? { attempts: 0, passes: 0 };
			c.attempts++;
			if (r.certResult === 'pass') c.passes++;
			certs.set(r.certAttempt, c);
		}
		if (!biggest || r.totalImpulse > biggest.impulse) biggest = { motorClass: r.motorClass, impulse: r.totalImpulse };
	}

	const [padLabel, padFlights] = [...byPad.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? [];

	return {
		cards: rows.length,
		flights: flown.length,
		flyers: flyers.size,
		juniorFlights: flown.filter((r) => r.junior).length,
		rejections: rows.filter((r) => r.rejected).length,
		misfires: rows.reduce((n, r) => n + r.misfires, 0),
		firstFlights: flown.filter((r) => r.firstFlight).length,
		impulse,
		impulseExact: exact,
		highPowerFlights: flown.filter((r) => classIndex(r.motorClass) > classIndex('G') || (r.massG ?? 0) > 1500).length,
		byClass: MOTOR_CLASSES.filter((c) => byClass.has(c)).map((c) => ({ motorClass: c, flights: byClass.get(c)! })),
		byOutcome,
		byHour: [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([hour, flights]) => ({ hour, flights })),
		busiestPad: padLabel ? { label: padLabel, flights: padFlights! } : null,
		topKits: [...byKit.values()].sort((a, b) => b.flights - a.flights || a.kit.localeCompare(b.kit)).slice(0, 5),
		certs: ([1, 2, 3] as CertLevel[]).filter((l) => certs.has(l)).map((level) => ({ level, ...certs.get(level)! })),
		biggest
	};
}

/** Human summary of total impulse, e.g. "4,210 N·s (about two M motors)". */
export function impulseSummary(ns: number): string {
	const n = Math.round(ns).toLocaleString('en-US');
	if (ns <= 0) return '0 N·s';
	const m = CLASS_MAX_IMPULSE.M;
	if (ns >= m) return `${n} N·s, about ${Math.round(ns / m)} full M motor${Math.round(ns / m) === 1 ? '' : 's'}`;
	const h = CLASS_MAX_IMPULSE.H;
	if (ns >= h) return `${n} N·s, about ${Math.round(ns / h)} full H motor${Math.round(ns / h) === 1 ? '' : 's'}`;
	return `${n} N·s`;
}
