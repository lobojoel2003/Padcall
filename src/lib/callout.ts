/**
 * The launch control officer's PA call, written automatically from a card.
 * `text` is shown on screen; `speech` is tuned for speech synthesis.
 */
import { articleFor, parseMotor, speakMotor } from './motors';
import type { CardInput } from './types';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

function countWord(n: number): string {
	return NUMBER_WORDS[n] ?? String(n);
}

function plural(s: string): string {
	return `${s}s`;
}

export interface Call {
	text: string;
	speech: string;
}

function motorPhrase(card: CardInput, spoken: boolean): string {
	const lines = card.motors.filter((m) => m.designation.trim());
	const describe = (designation: string) =>
		spoken ? speakMotor(designation) : (parseMotor(designation)?.designation ?? designation.trim());

	const parts = lines.map((m) => {
		const count = Math.max(1, m.count || 1);
		const name = describe(m.designation);
		if (count > 1) return `${spoken ? countWord(count) : count} ${plural(name)}`;
		const parsed = parseMotor(m.designation);
		return `${parsed ? articleFor(parsed.motorClass) : 'a'} ${name}`;
	});

	if (parts.length === 0) return '';
	const clustered = lines.length === 1 && Math.max(1, lines[0].count || 1) > 1;
	const joined = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
	return clustered ? `a cluster of ${joined}` : joined;
}

function firstName(full: string): string {
	return full.trim().split(/\s+/)[0] ?? '';
}

/**
 * Build the call for a racked flight. `pad` is the pad label, e.g. "C2".
 * `useFirstName` reads only the flyer's first name, which some clubs prefer.
 */
export function buildCall(card: CardInput, pad: string | null, opts: { useFirstName?: boolean } = {}): Call {
	const flyer = (opts.useFirstName ? firstName(card.flyerName) : card.flyerName.trim()) || 'a flyer';
	const rocket = card.rocketName.trim() || 'a rocket';
	const kit = card.kit.trim();
	const recovery =
		card.recovery === 'dual-deploy'
			? 'Dual deploy recovery.'
			: card.recovery === 'glide'
				? 'Glider recovery.'
				: card.recovery === 'helicopter'
					? 'Helicopter recovery.'
					: '';

	const build = (spoken: boolean) => {
		const out: string[] = [];
		if (card.headsUp) out.push('Heads up flight!');
		out.push(pad ? `On pad ${pad},` : 'Next up,');
		const stageText = card.stages > 1 ? `, a ${spoken ? countWord(card.stages) : card.stages}-stage flight` : '';
		const kitText = kit && kit.toLowerCase() !== rocket.toLowerCase() ? ` (${kit})` : '';
		const motors = motorPhrase(card, spoken);
		const rocketText = spoken ? rocket : `“${rocket}”`;
		out.push(`${flyer} with ${rocketText}${spoken ? '' : kitText}${stageText}${motors ? `, on ${motors}` : ''}.`);
		if (card.firstFlight) out.push('This is a first flight.');
		if (card.certAttempt > 0) out.push(`This is a Level ${card.certAttempt} certification attempt.`);
		if (recovery) out.push(recovery);
		return out.join(' ').replace(/,\s*,/g, ',');
	};

	return { text: build(false), speech: build(true) };
}

export const COUNTDOWN: Call = {
	text: 'Range is clear, sky is clear. Launch in 5… 4… 3… 2… 1…',
	speech: 'Range is clear, sky is clear. Launch in five. Four. Three. Two. One.'
};

export const RANGE_HOLD: Call = {
	text: 'Range is on hold. Stay clear of the pads.',
	speech: 'Attention. The range is on hold. Please stay clear of the pads.'
};
