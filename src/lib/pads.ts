/**
 * Pad suggestions for the launch control officer.
 *
 * A pad is eligible when it is enabled and free, its rack is far enough from
 * the flight line for the flight's installed impulse, its launcher fits the
 * rocket, its class limit covers the motor, and the club's away-cell rules
 * are met. Eligible pads are ranked so small rockets stay close to the line
 * and away-cell pads are kept for the flights that need them.
 */
import { classIndex, type MotorClass } from './motors';
import type { SafetyReport } from './safety';
import type { Launcher, Pad, PadLauncher, Rack } from './types';

export interface PadRules {
	awayCellMinClass: MotorClass;
	complexToAwayCell: boolean;
}

export interface FlightNeeds {
	launcher: Launcher;
	motorClass: MotorClass;
	minDistanceFt: number;
	complex: boolean;
}

export interface PadSuggestion {
	pad: Pad;
	rack: Rack;
	score: number;
	reasons: string[];
}

export interface PadRejection {
	pad: Pad;
	rack: Rack;
	reason: string;
}

export function needsFromReport(launcher: Launcher, report: SafetyReport): FlightNeeds {
	return {
		launcher,
		motorClass: report.impulse.motorClass,
		minDistanceFt: report.minDistanceFt,
		complex: report.complex
	};
}

export function launcherFits(card: Launcher, pad: PadLauncher): boolean {
	if (card === 'own') return pad === 'open';
	return card === pad;
}

export function requiresAwayCell(needs: FlightNeeds, rules: PadRules): boolean {
	return (
		classIndex(needs.motorClass) >= classIndex(rules.awayCellMinClass) || (rules.complexToAwayCell && needs.complex)
	);
}

/** Why a pad cannot take this flight, or null when it can. */
export function padRejection(
	needs: FlightNeeds,
	pad: Pad,
	rack: Rack,
	occupied: boolean,
	rules: PadRules
): string | null {
	if (!pad.enabled) return 'Pad is out of service';
	if (occupied) return 'Pad is occupied';
	if (!launcherFits(needs.launcher, pad.launcher)) return 'Launcher does not fit';
	if (classIndex(needs.motorClass) > classIndex(pad.maxClass)) return `Pad is limited to ${pad.maxClass}`;
	if (rack.distanceFt < needs.minDistanceFt)
		return `Rack is ${rack.distanceFt} ft out; flight needs ${needs.minDistanceFt} ft`;
	if (requiresAwayCell(needs, rules) && !rack.awayCell) return 'Flight must use the away cell';
	return null;
}

/**
 * Rank the pads that can take a flight, best first.
 * `occupiedPadIds` lists pads that already hold a rocket.
 */
export function suggestPads(
	needs: FlightNeeds,
	pads: Pad[],
	racks: Rack[],
	occupiedPadIds: Set<number>,
	rules: PadRules
): { suggestions: PadSuggestion[]; rejections: PadRejection[] } {
	const rackById = new Map(racks.map((r) => [r.id, r]));
	const suggestions: PadSuggestion[] = [];
	const rejections: PadRejection[] = [];
	const awayNeeded = requiresAwayCell(needs, rules);

	for (const pad of pads) {
		const rack = rackById.get(pad.rackId);
		if (!rack) continue;
		const reason = padRejection(needs, pad, rack, occupiedPadIds.has(pad.id), rules);
		if (reason) {
			rejections.push({ pad, rack, reason });
			continue;
		}
		const spareFt = rack.distanceFt - needs.minDistanceFt;
		const spareClasses = classIndex(pad.maxClass) - classIndex(needs.motorClass);
		let score = spareFt / 50 + spareClasses * 0.75 + rack.sort * 0.01 + pad.sort * 0.001;
		if (rack.awayCell && !awayNeeded) score += 25;

		const reasons = [
			`${rack.name}: ${rack.distanceFt} ft (needs ${needs.minDistanceFt} ft)`,
			pad.launcher === 'open' ? 'Open spot for own launcher' : `Fits ${pad.launcher.replace('-', ' ')}`
		];
		if (awayNeeded) reasons.push('Away cell required');
		suggestions.push({ pad, rack, score, reasons });
	}

	suggestions.sort((a, b) => a.score - b.score);
	return { suggestions, rejections };
}

/** A short explanation when nothing fits, using the most common rejection. */
export function noPadExplanation(rejections: PadRejection[]): string {
	if (rejections.length === 0) return 'No pads are configured.';
	const counts = new Map<string, number>();
	for (const r of rejections) {
		const key = r.reason.startsWith('Rack is') ? 'Racks are too close for this impulse' : r.reason;
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
	return `No free pad fits. ${top[0]} (${top[1]} of ${rejections.length} pads).`;
}
