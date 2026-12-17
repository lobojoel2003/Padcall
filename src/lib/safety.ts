/**
 * Range safety rules: certification requirements, minimum distances and
 * advisory checks, following the NAR Model Rocket and High Power Rocket
 * Safety Codes. Padcall advises; the RSO decides.
 */
import {
	CLASS_MAX_IMPULSE,
	classForImpulse,
	classIndex,
	installedImpulse,
	type InstalledImpulse,
	type MotorClass,
	type MotorEntry
} from './motors';
import type { CardInput, CertLevel } from './types';

/** Model rockets: at most 1500 g at liftoff (NFPA 1122). */
export const MODEL_MAX_MASS_G = 1500;
/** Model rockets: at most 320 N·s installed and 160 N·s per motor. */
export const MODEL_MAX_IMPULSE = 320;
export const MODEL_MAX_MOTOR_IMPULSE = 160;
/** Recommended minimum thrust-to-weight ratio at liftoff. */
export const MIN_THRUST_TO_WEIGHT = 5;

/** Highest class a flyer may fly at each certification level. */
export const CERT_MAX_CLASS: Record<CertLevel, MotorClass> = {
	0: 'G',
	1: 'I',
	2: 'L',
	3: 'O'
};

/** NAR Model Rocket Safety Code minimum safe distance (ft). */
const MODEL_DISTANCE: [MotorClass, number][] = [
	['C', 15],
	['H', 30] // through "two Gs" (320 N·s)
];

/** NAR HPR Safety Code minimum personnel distance (ft): [normal, complex]. */
const HPR_DISTANCE: [MotorClass, number, number][] = [
	['J', 100, 200],
	['K', 200, 300],
	['L', 300, 500],
	['M', 500, 1000],
	['N', 1000, 1500],
	['O', 1500, 2000]
];

export function isComplex(card: Pick<CardInput, 'motors' | 'stages'>): boolean {
	const motorCount = card.motors.reduce((n, m) => n + Math.max(1, m.count || 1), 0);
	return card.stages > 1 || motorCount > 1;
}

export function isHighPower(imp: InstalledImpulse, massG: number | null): boolean {
	return (
		classIndex(imp.largestMotorClass) > classIndex('G') ||
		imp.total > MODEL_MAX_IMPULSE + 1e-9 ||
		(massG ?? 0) > MODEL_MAX_MASS_G
	);
}

/** Minimum distance from spectators and personnel, in feet. */
export function minimumDistanceFt(imp: InstalledImpulse, highPower: boolean, complex: boolean): number {
	if (!highPower) {
		for (const [cls, ft] of MODEL_DISTANCE) {
			if (imp.total <= CLASS_MAX_IMPULSE[cls] + 1e-9) return ft;
		}
		return 30;
	}
	for (const [cls, normal, cx] of HPR_DISTANCE) {
		if (imp.total <= CLASS_MAX_IMPULSE[cls] + 1e-9) return complex ? cx : normal;
	}
	return complex ? 2000 : 1500;
}

/** The certification level needed to fly this stack. */
export function requiredCertLevel(imp: InstalledImpulse, massG: number | null): CertLevel {
	if (!isHighPower(imp, massG)) return 0;
	const i = classIndex(imp.motorClass);
	if (i > classIndex(CERT_MAX_CLASS[2])) return 3;
	if (i > classIndex(CERT_MAX_CLASS[1])) return 2;
	return 1;
}

export type CheckLevel = 'ok' | 'warn' | 'fail';

export interface SafetyCheck {
	id: string;
	level: CheckLevel;
	title: string;
	detail: string;
}

export interface SafetyReport {
	impulse: InstalledImpulse;
	highPower: boolean;
	complex: boolean;
	requiredCert: CertLevel;
	minDistanceFt: number;
	thrustToWeight: number | null;
	checks: SafetyCheck[];
	/** True when no check failed. */
	flyable: boolean;
}

function fmtImpulse(imp: InstalledImpulse): string {
	const n =
		imp.total >= 100 ? Math.round(imp.total).toLocaleString('en-US') : imp.total.toFixed(imp.total < 10 ? 2 : 1);
	return `${imp.exact ? '' : '≤ '}${n} N·s`;
}

/**
 * Everything the RSO and LCO need to know about a card before it flies.
 * `verifiedCert` lets the RSO override the level written on the card after
 * checking the flyer's membership card.
 */
export function assessCard(card: CardInput, verifiedCert?: CertLevel): SafetyReport {
	const imp = installedImpulse(card.motors);
	const highPower = isHighPower(imp, card.massG);
	const complex = isComplex(card);
	const requiredCert = requiredCertLevel(imp, card.massG);
	const minDistanceFt = minimumDistanceFt(imp, highPower, complex);
	const cert = verifiedCert ?? card.certLevel;
	const checks: SafetyCheck[] = [];

	if (imp.motorCount === 0) {
		checks.push({ id: 'motor', level: 'fail', title: 'No motor', detail: 'Add at least one motor designation.' });
	}
	if (imp.invalid.length) {
		checks.push({
			id: 'designation',
			level: 'fail',
			title: 'Unreadable motor',
			detail: `Not a motor designation: ${imp.invalid.join(', ')}. Use a form like C6-5 or H128W-14A.`
		});
	}

	if (imp.motorCount > 0) {
		const needed = requiredCert;
		const attempt = card.certAttempt;
		const reason = highPower && classIndex(imp.motorClass) <= classIndex('G') ? ' (over 1500 g at liftoff)' : '';
		if (cert >= needed) {
			checks.push({
				id: 'cert',
				level: 'ok',
				title: needed === 0 ? 'Model rocket' : `Level ${needed} flight`,
				detail:
					needed === 0
						? `${imp.motorClass} installed impulse (${fmtImpulse(imp)}). No certification needed.`
						: `${imp.motorClass} installed impulse (${fmtImpulse(imp)})${reason}; flyer holds Level ${cert}.`
			});
		} else if (attempt === needed && cert === needed - 1) {
			const single = imp.motorCount === 1;
			checks.push({
				id: 'cert',
				level: single ? 'warn' : 'fail',
				title: `Level ${needed} certification attempt`,
				detail: single
					? `Flyer holds ${cert ? `Level ${cert}` : 'no certification'} and is attempting Level ${needed} on a single ${imp.motorClass} motor. Witness and check recovery on return.`
					: `Certification flights must use a single motor; this stack has ${imp.motorCount}.`
			});
		} else {
			checks.push({
				id: 'cert',
				level: 'fail',
				title: `Needs Level ${needed}`,
				detail: `${imp.motorClass} installed impulse (${fmtImpulse(imp)})${reason} needs Level ${needed}; card states ${cert ? `Level ${cert}` : 'no certification'}.`
			});
		}

		if (card.junior && needed >= 2) {
			checks.push({
				id: 'junior',
				level: 'fail',
				title: 'Junior flyer',
				detail: 'Flyers under 18 may fly up to Level 1 (H and I) only, under the junior HPR program.'
			});
		} else if (card.junior && needed === 1) {
			checks.push({
				id: 'junior',
				level: 'warn',
				title: 'Junior HPR flight',
				detail: 'Confirm junior HPR eligibility and that a parent or guardian is present.'
			});
		}
		if (card.certAttempt > 0 && card.certAttempt !== needed) {
			checks.push({
				id: 'attempt',
				level: 'warn',
				title: 'Attempt does not match motor',
				detail: `Card claims a Level ${card.certAttempt} attempt but the motor is a Level ${needed || 'model'} motor.`
			});
		}
	}

	let thrustToWeight: number | null = null;
	if (imp.averageThrust && card.massG && card.massG > 0) {
		// First-stage thrust only: for staged flights assume one motor on the pad.
		const thrust = card.stages > 1 ? imp.averageThrust / imp.motorCount : imp.averageThrust;
		thrustToWeight = thrust / ((card.massG / 1000) * 9.80665);
		if (thrustToWeight < 3) {
			checks.push({
				id: 'twr',
				level: 'fail',
				title: `Thrust-to-weight ${thrustToWeight.toFixed(1)}:1`,
				detail: 'Average thrust is too low for the liftoff mass. Use a larger motor or lighten the rocket.'
			});
		} else if (thrustToWeight < MIN_THRUST_TO_WEIGHT) {
			checks.push({
				id: 'twr',
				level: 'warn',
				title: `Thrust-to-weight ${thrustToWeight.toFixed(1)}:1`,
				detail: `Below the recommended ${MIN_THRUST_TO_WEIGHT}:1 average. Check rail exit speed with a sim.`
			});
		} else {
			checks.push({
				id: 'twr',
				level: 'ok',
				title: `Thrust-to-weight ${thrustToWeight.toFixed(1)}:1`,
				detail: 'Average thrust over liftoff weight.'
			});
		}
	} else if (imp.motorCount > 0 && !card.massG) {
		checks.push({
			id: 'mass',
			level: 'warn',
			title: 'No liftoff mass',
			detail: 'Weigh the rocket with the motor installed.'
		});
	}

	if (highPower && card.recovery !== 'dual-deploy' && classIndex(imp.motorClass) >= classIndex('K')) {
		checks.push({
			id: 'recovery',
			level: 'warn',
			title: 'Single deployment on a big motor',
			detail: 'K and above usually fly dual deploy so the rocket drifts less.'
		});
	}

	if (complex) {
		checks.push({
			id: 'complex',
			level: 'warn',
			title: 'Complex flight',
			detail: `${card.stages > 1 ? `${card.stages} stages` : `${imp.motorCount} motors clustered`}: uses the complex distance column and is called heads-up.`
		});
	}

	return {
		impulse: imp,
		highPower,
		complex,
		requiredCert,
		minDistanceFt,
		thrustToWeight,
		checks,
		flyable: !checks.some((c) => c.level === 'fail')
	};
}

export function impulseLabel(imp: Pick<InstalledImpulse, 'total' | 'exact'>): string {
	return fmtImpulse(imp as InstalledImpulse);
}

export { classForImpulse };
export type { MotorEntry };
