import type { MotorClass, MotorEntry } from './motors';

export type CertLevel = 0 | 1 | 2 | 3;
export type MemberOrg = 'NAR' | 'TRA' | 'other' | 'none';
export type Recovery = 'parachute' | 'streamer' | 'dual-deploy' | 'tumble' | 'glide' | 'helicopter' | 'other';
export type Launcher = 'rod-1/8' | 'rod-3/16' | 'rod-1/4' | 'rail-1010' | 'rail-1515' | 'own';
export type PadLauncher = Exclude<Launcher, 'own'> | 'open';

export const LAUNCHERS: { value: Launcher; label: string }[] = [
	{ value: 'rod-1/8', label: '1/8" rod' },
	{ value: 'rod-3/16', label: '3/16" rod' },
	{ value: 'rod-1/4', label: '1/4" rod' },
	{ value: 'rail-1010', label: '1010 rail' },
	{ value: 'rail-1515', label: '1515 rail' },
	{ value: 'own', label: 'My own launcher' }
];

export const PAD_LAUNCHERS: { value: PadLauncher; label: string }[] = [
	...LAUNCHERS.filter((l) => l.value !== 'own').map((l) => ({
		value: l.value as PadLauncher,
		label: l.label
	})),
	{ value: 'open', label: 'Open spot (own launcher)' }
];

export const RECOVERY: { value: Recovery; label: string }[] = [
	{ value: 'parachute', label: 'Parachute' },
	{ value: 'streamer', label: 'Streamer' },
	{ value: 'dual-deploy', label: 'Dual deploy' },
	{ value: 'tumble', label: 'Tumble / featherweight' },
	{ value: 'glide', label: 'Glide' },
	{ value: 'helicopter', label: 'Helicopter' },
	{ value: 'other', label: 'Other' }
];

export const ORGS: { value: MemberOrg; label: string }[] = [
	{ value: 'NAR', label: 'NAR' },
	{ value: 'TRA', label: 'Tripoli' },
	{ value: 'other', label: 'Other' },
	{ value: 'none', label: 'Not a member' }
];

export const CERT_LABELS: Record<CertLevel, string> = {
	0: 'No HPR certification',
	1: 'Level 1',
	2: 'Level 2',
	3: 'Level 3'
};

/** Short launcher names for tight spaces such as pad tiles. */
export function launcherShort(value: string): string {
	return value === 'open' ? 'Open spot' : value === 'own' ? 'Own launcher' : launcherLabel(value);
}

export function launcherLabel(value: string): string {
	return (
		PAD_LAUNCHERS.find((l) => l.value === value)?.label ?? LAUNCHERS.find((l) => l.value === value)?.label ?? value
	);
}

export function recoveryLabel(value: string): string {
	return RECOVERY.find((r) => r.value === value)?.label ?? value;
}

/** What the flyer writes on a card. Lengths in millimetres, mass in grams. */
export interface CardInput {
	flyerName: string;
	flyerOrg: MemberOrg;
	memberNo: string;
	certLevel: CertLevel;
	junior: boolean;
	rocketName: string;
	kit: string;
	color: string;
	lengthMm: number | null;
	diameterMm: number | null;
	massG: number | null;
	recovery: Recovery;
	launcher: Launcher;
	motors: MotorEntry[];
	stages: number;
	firstFlight: boolean;
	headsUp: boolean;
	/** Level being attempted on this flight, 0 for none. */
	certAttempt: CertLevel;
	notes: string;
}

export type CardStatus = 'submitted' | 'approved' | 'rejected' | 'racked' | 'flown' | 'scrubbed';

export type Outcome = 'nominal' | 'recovery-issue' | 'cato' | 'unstable' | 'lost';

export const OUTCOMES: { value: Outcome; label: string; short: string }[] = [
	{ value: 'nominal', label: 'Good flight', short: 'Good' },
	{ value: 'recovery-issue', label: 'Recovery issue', short: 'Recovery' },
	{ value: 'unstable', label: 'Unstable / skywriter', short: 'Unstable' },
	{ value: 'cato', label: 'CATO (motor failure)', short: 'CATO' },
	{ value: 'lost', label: 'Lost / not recovered', short: 'Lost' }
];

export const STATUS_LABELS: Record<CardStatus, string> = {
	submitted: 'Waiting for RSO',
	approved: 'Ready for a pad',
	rejected: 'Needs changes',
	racked: 'On the pad',
	flown: 'Flown',
	scrubbed: 'Scrubbed'
};

export interface RsoChecklist {
	stability: boolean;
	recovery: boolean;
	retention: boolean;
	guides: boolean;
	structure: boolean;
	electronics: boolean;
	motorMatches: boolean;
	certSeen: boolean;
}

export const RSO_CHECKS: { key: keyof RsoChecklist; label: string; hint: string }[] = [
	{ key: 'stability', label: 'Stable', hint: 'CG ahead of CP with the motor installed' },
	{ key: 'recovery', label: 'Recovery ready', hint: 'Protected, packed, attached, sized for the mass' },
	{ key: 'retention', label: 'Motor retained', hint: 'Clip, retainer or friction fit cannot kick out' },
	{ key: 'guides', label: 'Guides secure', hint: 'Lug or rail buttons fit the launcher on the card' },
	{ key: 'structure', label: 'Airframe sound', hint: 'Fins, body and nose cone are firm' },
	{ key: 'electronics', label: 'Electronics safe', hint: 'Deployment charges disarmed until on the pad' },
	{ key: 'motorMatches', label: 'Motor matches card', hint: 'Certified motor, same designation as listed' },
	{ key: 'certSeen', label: 'Membership seen', hint: 'Member card and certification level checked' }
];

export interface Card extends CardInput {
	id: string;
	launchId: number;
	status: CardStatus;
	source: 'prep' | 'home' | 'paper';
	createdAt: string;
	updatedAt: string;
	totalImpulse: number;
	impulseExact: boolean;
	motorClass: MotorClass;
	rsoName: string | null;
	rsoSignature: string | null;
	rsoChecklist: RsoChecklist | null;
	rsoAt: string | null;
	rsoReason: string | null;
	/** Certification level the RSO verified, when it differs from the card. */
	verifiedCert: CertLevel | null;
	/** True when the RSO has turned this card back at least once. */
	wasRejected: boolean;
	padId: number | null;
	padLabel: string | null;
	rackedAt: string | null;
	calledAt: string | null;
	misfires: number;
	launchedAt: string | null;
	outcome: Outcome | null;
	outcomeNote: string | null;
	certResult: 'pass' | 'fail' | null;
	purged: boolean;
}

export interface Rack {
	id: number;
	name: string;
	distanceFt: number;
	awayCell: boolean;
	sort: number;
}

export interface Pad {
	id: number;
	rackId: number;
	label: string;
	launcher: PadLauncher;
	maxClass: MotorClass;
	enabled: boolean;
	sort: number;
}

export interface Launch {
	id: number;
	name: string;
	site: string;
	date: string;
	waiverFt: number | null;
	openedAt: string;
	closedAt: string | null;
	purgedAt: string | null;
	syncedAt: string | null;
	rangeStatus: 'open' | 'hold' | 'closed';
}

export type Units = 'imperial' | 'metric';

/** Club settings that are safe to send to every browser. */
export interface ClubSettings {
	clubName: string;
	site: string;
	units: Units;
	/** Address printed in card QR codes, e.g. http://padcall.local */
	fieldUrl: string;
	/** Days after a launch closes before personal data is purged. Null keeps data. */
	retentionDays: number | null;
	/** Flights at or above this class must use an away cell. */
	awayCellMinClass: MotorClass;
	/** Complex flights (clusters, staging) must use an away cell. */
	complexToAwayCell: boolean;
	requireSignature: boolean;
	speechRate: number;
	syncUrl: string;
}
