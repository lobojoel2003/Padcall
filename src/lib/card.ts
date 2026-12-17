import { parseMotor, type MotorEntry } from './motors';
import {
	LAUNCHERS,
	ORGS,
	RECOVERY,
	type CardInput,
	type CertLevel,
	type Launcher,
	type MemberOrg,
	type Recovery
} from './types';

export const LIMITS = {
	name: 80,
	memberNo: 20,
	rocketName: 60,
	kit: 60,
	color: 40,
	notes: 200,
	motors: 6,
	motorCount: 9,
	stages: 3
} as const;

export function emptyCard(): CardInput {
	return {
		flyerName: '',
		flyerOrg: 'NAR',
		memberNo: '',
		certLevel: 0,
		junior: false,
		rocketName: '',
		kit: '',
		color: '',
		lengthMm: null,
		diameterMm: null,
		massG: null,
		recovery: 'parachute',
		launcher: 'rod-1/8',
		motors: [{ designation: '', count: 1, impulse: null }],
		stages: 1,
		firstFlight: false,
		headsUp: false,
		certAttempt: 0,
		notes: ''
	};
}

function text(v: unknown, max: number): string {
	return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function positive(v: unknown, max: number): number | null {
	const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
	return typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= max ? n : null;
}

function oneOf<T extends string>(v: unknown, options: { value: T }[], fallback: T): T {
	return options.some((o) => o.value === v) ? (v as T) : fallback;
}

function certLevel(v: unknown): CertLevel {
	const n = Number(v);
	return n === 1 || n === 2 || n === 3 ? n : 0;
}

function bool(v: unknown): boolean {
	return v === true || v === 'true' || v === 'on' || v === 1 || v === '1';
}

/** Coerce untrusted input (JSON from a form or a QR code) into a card. */
export function sanitizeCard(raw: unknown): CardInput {
	const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
	const motors: MotorEntry[] = (Array.isArray(r.motors) ? r.motors : [])
		.slice(0, LIMITS.motors)
		.map((m) => {
			const o = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
			const designation = text(o.designation, 24).toUpperCase().replace(/\s+/g, '');
			return {
				designation,
				count: Math.min(LIMITS.motorCount, Math.max(1, Math.floor(Number(o.count) || 1))),
				impulse: positive(o.impulse, 50000)
			};
		})
		.filter((m) => m.designation);

	return {
		flyerName: text(r.flyerName, LIMITS.name),
		flyerOrg: oneOf<MemberOrg>(r.flyerOrg, ORGS, 'none'),
		memberNo: text(r.memberNo, LIMITS.memberNo),
		certLevel: certLevel(r.certLevel),
		junior: bool(r.junior),
		rocketName: text(r.rocketName, LIMITS.rocketName),
		kit: text(r.kit, LIMITS.kit),
		color: text(r.color, LIMITS.color),
		lengthMm: positive(r.lengthMm, 20000),
		diameterMm: positive(r.diameterMm, 1000),
		massG: positive(r.massG, 500000),
		recovery: oneOf<Recovery>(r.recovery, RECOVERY, 'parachute'),
		launcher: oneOf<Launcher>(r.launcher, LAUNCHERS, 'rod-1/8'),
		motors,
		stages: Math.min(LIMITS.stages, Math.max(1, Math.floor(Number(r.stages) || 1))),
		firstFlight: bool(r.firstFlight),
		headsUp: bool(r.headsUp),
		certAttempt: certLevel(r.certAttempt),
		notes: text(r.notes, LIMITS.notes)
	};
}

export type CardErrors = Partial<Record<keyof CardInput | 'motor', string>>;

/** Field errors that stop a card being submitted. Safety advice is separate. */
export function validateCard(card: CardInput): CardErrors {
	const errors: CardErrors = {};
	if (!card.flyerName) errors.flyerName = 'Enter the flyer’s name.';
	if (!card.rocketName) errors.rocketName = 'Name the rocket so the LCO can call it.';
	if (card.motors.length === 0) errors.motors = 'Add at least one motor.';
	const bad = card.motors.filter((m) => !parseMotor(m.designation));
	if (bad.length) errors.motor = `Check the motor designation: ${bad.map((m) => m.designation).join(', ')}`;
	if ((card.flyerOrg === 'NAR' || card.flyerOrg === 'TRA') && card.certLevel > 0 && !card.memberNo)
		errors.memberNo = 'Certified flyers need a membership number.';
	if (card.certAttempt > 0 && card.certAttempt !== card.certLevel + 1)
		errors.certAttempt = `With ${card.certLevel ? `Level ${card.certLevel}` : 'no certification'} you can only attempt Level ${card.certLevel + 1}.`;
	if (card.junior && card.certLevel > 1) errors.certLevel = 'Juniors can hold Level 1 at most.';
	return errors;
}
