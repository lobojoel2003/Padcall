/**
 * Rocket motor designations and impulse classes.
 *
 * A motor designation such as `H128W-14A` encodes the total-impulse class
 * (`H`), the average thrust in newtons (`128`), an optional propellant code
 * (`W`) and an optional ejection delay (`14A`). The letter class doubles the
 * permitted total impulse at every step, starting from 1/4A (0.625 N·s).
 */

export const MOTOR_CLASSES = [
	'1/4A',
	'1/2A',
	'A',
	'B',
	'C',
	'D',
	'E',
	'F',
	'G',
	'H',
	'I',
	'J',
	'K',
	'L',
	'M',
	'N',
	'O'
] as const;

export type MotorClass = (typeof MOTOR_CLASSES)[number];

/** Upper total-impulse bound (N·s) for each class, inclusive. */
export const CLASS_MAX_IMPULSE: Record<MotorClass, number> = {
	'1/4A': 0.625,
	'1/2A': 1.25,
	A: 2.5,
	B: 5,
	C: 10,
	D: 20,
	E: 40,
	F: 80,
	G: 160,
	H: 320,
	I: 640,
	J: 1280,
	K: 2560,
	L: 5120,
	M: 10240,
	N: 20480,
	O: 40960
};

export function classIndex(c: MotorClass): number {
	return MOTOR_CLASSES.indexOf(c);
}

export function isMotorClass(value: unknown): value is MotorClass {
	return typeof value === 'string' && (MOTOR_CLASSES as readonly string[]).includes(value);
}

/** Lower total-impulse bound (N·s, exclusive) for a class. */
export function classMinImpulse(c: MotorClass): number {
	const i = classIndex(c);
	return i === 0 ? 0 : CLASS_MAX_IMPULSE[MOTOR_CLASSES[i - 1]];
}

/** Classify a total impulse in N·s. Values above O are reported as O. */
export function classForImpulse(ns: number): MotorClass {
	for (const c of MOTOR_CLASSES) {
		if (ns <= CLASS_MAX_IMPULSE[c] + 1e-9) return c;
	}
	return 'O';
}

export interface ParsedMotor {
	/** Designation as typed, normalised to upper case without spaces. */
	designation: string;
	motorClass: MotorClass;
	/** Average thrust in newtons, when the designation states one. */
	averageThrust: number | null;
	/** Propellant code such as `W` or `BS`, when present. */
	propellant: string | null;
	/** Ejection delay part after the dash, e.g. `14A`, `5`, `P`. */
	delay: string | null;
}

const DESIGNATION = /^(1\/4A|1\/2A|[A-O])(\d+(?:\.\d+)?)([A-Z]{1,3})?(?:-([0-9]{1,2}[A-Z]{0,2}|P|M|S|L|SL))?$/;

/**
 * Parse a motor designation. Accepts common forms:
 * `C6-5`, `1/2A6-2`, `A10-3T`, `F15-4`, `G80T-7`, `H128W-14A`, `J350W`, `K1100T-P`.
 * Returns `null` when the text is not a recognisable designation.
 */
export function parseMotor(raw: string): ParsedMotor | null {
	const designation = raw.trim().toUpperCase().replace(/\s+/g, '').replace(/–|—/g, '-');
	if (!designation) return null;
	const m = DESIGNATION.exec(designation);
	if (!m) return null;
	const [, cls, thrust, propellant, delay] = m;
	return {
		designation,
		motorClass: cls as MotorClass,
		averageThrust: thrust ? Number(thrust) : null,
		propellant: propellant ?? null,
		delay: delay ?? null
	};
}

/** A motor line on a flight card: one designation, possibly clustered. */
export interface MotorEntry {
	designation: string;
	/** Number of identical motors (clusters). */
	count: number;
	/** Exact total impulse per motor in N·s, if the flyer knows it. */
	impulse?: number | null;
}

export interface InstalledImpulse {
	/** Installed total impulse in N·s. Upper bound when `exact` is false. */
	total: number;
	exact: boolean;
	motorClass: MotorClass;
	/** Largest single-motor class in the stack. */
	largestMotorClass: MotorClass;
	motorCount: number;
	/** Sum of the average thrust of every first-stage motor that states one. */
	averageThrust: number | null;
	invalid: string[];
}

/**
 * Work out the total installed impulse of a flight. When the flyer has not
 * stated an exact impulse for a motor, the class upper bound is used, which
 * errs on the side of larger safe distances.
 */
export function installedImpulse(motors: MotorEntry[]): InstalledImpulse {
	let total = 0;
	let exact = true;
	let largest = 0;
	let count = 0;
	let thrust = 0;
	let thrustKnown = false;
	const invalid: string[] = [];

	for (const entry of motors) {
		const n = Math.max(1, Math.floor(entry.count || 1));
		const parsed = parseMotor(entry.designation);
		if (!parsed) {
			if (entry.designation.trim()) invalid.push(entry.designation.trim());
			continue;
		}
		const max = CLASS_MAX_IMPULSE[parsed.motorClass];
		const min = classMinImpulse(parsed.motorClass);
		let per = max;
		if (entry.impulse != null && entry.impulse > min && entry.impulse <= max) {
			per = entry.impulse;
		} else {
			exact = false;
		}
		total += per * n;
		count += n;
		largest = Math.max(largest, classIndex(parsed.motorClass));
		if (parsed.averageThrust != null) {
			thrust += parsed.averageThrust * n;
			thrustKnown = true;
		}
	}

	return {
		total,
		exact: exact && count > 0,
		motorClass: classForImpulse(total),
		largestMotorClass: MOTOR_CLASSES[largest],
		motorCount: count,
		averageThrust: thrustKnown ? thrust : null,
		invalid
	};
}

/** Propellant codes that read well over a PA. Unknown codes are left out. */
const PROPELLANT_NAMES: Record<string, string> = {
	W: 'White Lightning',
	T: 'Blue Thunder',
	J: 'Blackjack',
	R: 'Redline',
	G: 'Mojave Green',
	ST: 'Super Thunder',
	DM: 'Dark Matter',
	SS: 'Smoky Sam',
	WT: 'White Thunder',
	BS: 'Blue Streak',
	IM: 'Imax',
	VM: 'Vmax',
	SK: 'Skidmark',
	RL: 'Red Lightning'
};

/** Spoken name of a class letter, e.g. "half A". */
export function speakClass(c: MotorClass): string {
	if (c === '1/4A') return 'quarter A';
	if (c === '1/2A') return 'half A';
	return c;
}

const AN_LETTERS = new Set(['A', 'E', 'F', 'H', 'I', 'L', 'M', 'N', 'O']);

/** The indefinite article to use before a spoken motor designation. */
export function articleFor(c: MotorClass): 'a' | 'an' {
	if (c === '1/4A' || c === '1/2A') return 'a';
	return AN_LETTERS.has(c) ? 'an' : 'a';
}

/**
 * Render a designation for speech: `H128W-14A` → "H 128 White Lightning",
 * `C6-5` → "C 6", `1/2A6-2` → "half A 6". Delays are not spoken.
 */
export function speakMotor(designation: string): string {
	const p = parseMotor(designation);
	if (!p) return designation.trim();
	const parts = [speakClass(p.motorClass)];
	if (p.averageThrust != null) parts.push(String(p.averageThrust));
	// Estes-style suffixes on small motors are case sizes, not propellants.
	const named = p.propellant && classIndex(p.motorClass) >= classIndex('D');
	if (named && PROPELLANT_NAMES[p.propellant!]) parts.push(PROPELLANT_NAMES[p.propellant!]);
	return parts.join(' ');
}
