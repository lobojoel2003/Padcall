import type { Card } from '#lib/types.ts';

const ANON_COLUMNS = [
	'card',
	'status',
	'motor_class',
	'motors',
	'installed_impulse_ns',
	'impulse_exact',
	'stages',
	'mass_g',
	'recovery',
	'launcher',
	'kit',
	'pad',
	'launched_at',
	'outcome',
	'misfires',
	'cert_level',
	'cert_attempt',
	'cert_result',
	'junior',
	'first_flight',
	'heads_up'
] as const;

const PERSONAL_COLUMNS = ['flyer', 'member_org', 'member_no', 'rocket', 'rso'] as const;

function cell(v: unknown): string {
	if (v == null) return '';
	const s = String(v);
	// Quote, and neutralise spreadsheet formulas.
	const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
	return /[",\n\r]/.test(safe) || safe !== s ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Flights as CSV. Personal columns only when asked for and still held. */
export function cardsCsv(cards: Card[], includePersonal: boolean): string {
	const header = [...ANON_COLUMNS, ...(includePersonal ? PERSONAL_COLUMNS : [])];
	const lines = cards.map((c) => {
		const anon = [
			c.id,
			c.status,
			c.motorClass,
			c.motors.map((m) => (m.count > 1 ? `${m.count}x${m.designation}` : m.designation)).join(' + '),
			Math.round(c.totalImpulse * 100) / 100,
			c.impulseExact ? 'yes' : 'no',
			c.stages,
			c.massG == null ? '' : Math.round(c.massG),
			c.recovery,
			c.launcher,
			c.kit,
			c.padLabel,
			c.launchedAt,
			c.outcome,
			c.misfires,
			c.certLevel,
			c.certAttempt,
			c.certResult,
			c.junior ? 'yes' : 'no',
			c.firstFlight ? 'yes' : 'no',
			c.headsUp ? 'yes' : 'no'
		];
		const personal = includePersonal ? [c.flyerName, c.flyerOrg, c.memberNo, c.rocketName, c.rsoName] : [];
		return [...anon, ...personal].map(cell).join(',');
	});
	return [header.join(','), ...lines].join('\r\n') + '\r\n';
}
