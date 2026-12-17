import { createHmac, randomBytes } from 'node:crypto';
import { newCardCode, normalizeCode } from '#lib/cardcode.ts';
import { installedImpulse, isMotorClass, type MotorClass, type MotorEntry } from '#lib/motors.ts';
import type { FlightRow } from '#lib/stats.ts';
import type {
	Card,
	CardInput,
	CardStatus,
	CertLevel,
	ClubSettings,
	Launch,
	Outcome,
	Pad,
	PadLauncher,
	Rack,
	RsoChecklist
} from '#lib/types.ts';
import { db, tx } from './db';

export class RepoError extends Error {
	constructor(
		message: string,
		readonly status = 400
	) {
		super(message);
	}
}

const now = () => new Date().toISOString();

type Row = Record<string, unknown>;

/* ------------------------------------------------------------------ */
/* Settings                                                            */

export const DEFAULT_SETTINGS: ClubSettings = {
	clubName: 'Rocketry Club',
	site: '',
	units: 'imperial',
	fieldUrl: 'http://padcall.local',
	retentionDays: 30,
	awayCellMinClass: 'L',
	complexToAwayCell: false,
	requireSignature: true,
	speechRate: 1,
	syncUrl: ''
};

export function getSettings(): ClubSettings {
	const row = db().prepare(`SELECT value FROM settings WHERE key = 'club'`).get() as Row | undefined;
	const stored = row ? (JSON.parse(String(row.value)) as Partial<ClubSettings>) : {};
	return { ...DEFAULT_SETTINGS, ...stored };
}

export function saveSettings(patch: Partial<ClubSettings>): ClubSettings {
	const next = { ...getSettings(), ...patch };
	db()
		.prepare(
			`INSERT INTO settings (key, value) VALUES ('club', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
		)
		.run(JSON.stringify(next));
	return next;
}

export type SecretKey = 'officerPin' | 'sessionSecret' | 'syncToken';

export function getSecret(key: SecretKey): string | null {
	const row = db().prepare(`SELECT value FROM settings WHERE key = ?`).get(`secret:${key}`) as Row | undefined;
	return row ? String(row.value) : null;
}

export function setSecret(key: SecretKey, value: string | null): void {
	if (value === null) {
		db().prepare(`DELETE FROM settings WHERE key = ?`).run(`secret:${key}`);
	} else {
		db()
			.prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
			.run(`secret:${key}`, value);
	}
}

/* ------------------------------------------------------------------ */
/* Launches                                                            */

function rowToLaunch(r: Row): Launch {
	return {
		id: Number(r.id),
		name: String(r.name),
		site: String(r.site ?? ''),
		date: String(r.date),
		waiverFt: r.waiver_ft == null ? null : Number(r.waiver_ft),
		openedAt: String(r.opened_at),
		closedAt: (r.closed_at as string) ?? null,
		purgedAt: (r.purged_at as string) ?? null,
		syncedAt: (r.synced_at as string) ?? null,
		rangeStatus: (r.range_status as Launch['rangeStatus']) ?? 'open'
	};
}

export function currentLaunch(): Launch | null {
	const r = db().prepare(`SELECT * FROM launches WHERE closed_at IS NULL ORDER BY id DESC LIMIT 1`).get() as
		Row | undefined;
	return r ? rowToLaunch(r) : null;
}

export function getLaunch(id: number): Launch | null {
	const r = db().prepare(`SELECT * FROM launches WHERE id = ?`).get(id) as Row | undefined;
	return r ? rowToLaunch(r) : null;
}

export function listLaunches(): (Launch & { cards: number; flights: number })[] {
	const rows = db()
		.prepare(
			`SELECT l.*, COUNT(c.id) AS cards, SUM(c.status = 'flown') AS flights
			 FROM launches l LEFT JOIN cards c ON c.launch_id = l.id
			 GROUP BY l.id ORDER BY l.date DESC, l.id DESC`
		)
		.all() as Row[];
	return rows.map((r) => ({ ...rowToLaunch(r), cards: Number(r.cards ?? 0), flights: Number(r.flights ?? 0) }));
}

export function openLaunch(input: { name: string; site: string; date: string; waiverFt: number | null }): Launch {
	return tx(db(), () => {
		if (currentLaunch()) throw new RepoError('Close the current launch before opening another.', 409);
		const r = db()
			.prepare(
				`INSERT INTO launches (name, site, date, waiver_ft, opened_at, salt) VALUES (?, ?, ?, ?, ?, ?) RETURNING *`
			)
			.get(input.name, input.site, input.date, input.waiverFt, now(), randomBytes(16).toString('hex')) as Row;
		const launch = rowToLaunch(r);
		logActivity(launch.id, null, 'launch', `Launch opened: ${launch.name}`);
		return launch;
	});
}

export function closeLaunch(id: number): void {
	tx(db(), () => {
		const n = db()
			.prepare(`UPDATE launches SET closed_at = ?, range_status = 'closed' WHERE id = ? AND closed_at IS NULL`)
			.run(now(), id);
		if (!n.changes) throw new RepoError('That launch is not open.', 409);
		db()
			.prepare(
				`UPDATE cards SET status = 'scrubbed', pad_id = NULL, updated_at = ? WHERE launch_id = ? AND status = 'racked'`
			)
			.run(now(), id);
		logActivity(id, null, 'launch', 'Launch closed');
	});
}

export function reopenLaunch(id: number): void {
	tx(db(), () => {
		const launch = getLaunch(id);
		if (!launch || !launch.closedAt) throw new RepoError('That launch is not closed.', 409);
		if (launch.purgedAt)
			throw new RepoError('Personal data for this launch has been purged; it cannot be reopened.', 409);
		if (currentLaunch()) throw new RepoError('Close the current launch first.', 409);
		db().prepare(`UPDATE launches SET closed_at = NULL, range_status = 'open' WHERE id = ?`).run(id);
		logActivity(id, null, 'launch', 'Launch reopened');
	});
}

export function setRangeStatus(id: number, status: Launch['rangeStatus']): void {
	db().prepare(`UPDATE launches SET range_status = ? WHERE id = ?`).run(status, id);
	logActivity(
		id,
		null,
		'range',
		status === 'hold' ? 'Range on hold' : status === 'open' ? 'Range open' : 'Range closed'
	);
}

export function markSynced(id: number): void {
	db().prepare(`UPDATE launches SET synced_at = ? WHERE id = ?`).run(now(), id);
}

/* ------------------------------------------------------------------ */
/* Racks and pads                                                      */

function rowToRack(r: Row): Rack {
	return {
		id: Number(r.id),
		name: String(r.name),
		distanceFt: Number(r.distance_ft),
		awayCell: Boolean(r.away_cell),
		sort: Number(r.sort)
	};
}

function rowToPad(r: Row): Pad {
	return {
		id: Number(r.id),
		rackId: Number(r.rack_id),
		label: String(r.label),
		launcher: r.launcher as PadLauncher,
		maxClass: r.max_class as MotorClass,
		enabled: Boolean(r.enabled),
		sort: Number(r.sort)
	};
}

export function listRacks(): Rack[] {
	return (db().prepare(`SELECT * FROM racks ORDER BY sort, id`).all() as Row[]).map(rowToRack);
}

export function listPads(): Pad[] {
	return (
		db()
			.prepare(`SELECT p.* FROM pads p JOIN racks r ON r.id = p.rack_id ORDER BY r.sort, r.id, p.sort, p.id`)
			.all() as Row[]
	).map(rowToPad);
}

export function saveRack(rack: Omit<Rack, 'id'> & { id?: number }): Rack {
	const conn = db();
	if (rack.id) {
		conn
			.prepare(`UPDATE racks SET name = ?, distance_ft = ?, away_cell = ?, sort = ? WHERE id = ?`)
			.run(rack.name, rack.distanceFt, rack.awayCell ? 1 : 0, rack.sort, rack.id);
		return rowToRack(conn.prepare(`SELECT * FROM racks WHERE id = ?`).get(rack.id) as Row);
	}
	return rowToRack(
		conn
			.prepare(`INSERT INTO racks (name, distance_ft, away_cell, sort) VALUES (?, ?, ?, ?) RETURNING *`)
			.get(rack.name, rack.distanceFt, rack.awayCell ? 1 : 0, rack.sort) as Row
	);
}

function padInUse(padId: number): boolean {
	return Boolean(db().prepare(`SELECT 1 FROM cards WHERE pad_id = ? AND status = 'racked'`).get(padId));
}

export function deleteRack(id: number): void {
	const pads = db().prepare(`SELECT id FROM pads WHERE rack_id = ?`).all(id) as Row[];
	if (pads.some((p) => padInUse(Number(p.id)))) throw new RepoError('A rocket is on one of this rack’s pads.', 409);
	db().prepare(`DELETE FROM racks WHERE id = ?`).run(id);
}

export function savePad(pad: Omit<Pad, 'id'> & { id?: number }): Pad {
	const conn = db();
	try {
		if (pad.id) {
			conn
				.prepare(
					`UPDATE pads SET rack_id = ?, label = ?, launcher = ?, max_class = ?, enabled = ?, sort = ? WHERE id = ?`
				)
				.run(pad.rackId, pad.label, pad.launcher, pad.maxClass, pad.enabled ? 1 : 0, pad.sort, pad.id);
			return rowToPad(conn.prepare(`SELECT * FROM pads WHERE id = ?`).get(pad.id) as Row);
		}
		return rowToPad(
			conn
				.prepare(
					`INSERT INTO pads (rack_id, label, launcher, max_class, enabled, sort) VALUES (?, ?, ?, ?, ?, ?) RETURNING *`
				)
				.get(pad.rackId, pad.label, pad.launcher, pad.maxClass, pad.enabled ? 1 : 0, pad.sort) as Row
		);
	} catch (e) {
		if (String(e).includes('UNIQUE')) throw new RepoError(`Pad label ${pad.label} is already in use.`, 409);
		throw e;
	}
}

export function deletePad(id: number): void {
	if (padInUse(id)) throw new RepoError('A rocket is on this pad.', 409);
	db().prepare(`DELETE FROM pads WHERE id = ?`).run(id);
}

/**
 * A typical club range: low, mid and high power racks plus an away cell.
 * Runs once, on a new database, so a club that removes every rack keeps it that way.
 */
export function seedDefaultRange(): void {
	tx(db(), () => {
		const seeded = db().prepare(`SELECT 1 FROM settings WHERE key = 'seeded:range'`).get();
		const existing = db().prepare(`SELECT COUNT(*) AS n FROM racks`).get() as Row;
		db().prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('seeded:range', '1')`).run();
		if (seeded || Number(existing.n) > 0) return;
		const layout: { name: string; ft: number; away: boolean; pads: [PadLauncher, MotorClass][] }[] = [
			{
				name: 'A · Low power',
				ft: 30,
				away: false,
				pads: [
					['rod-1/8', 'G'],
					['rod-1/8', 'G'],
					['rod-3/16', 'G'],
					['rod-3/16', 'G'],
					['rod-1/4', 'G'],
					['open', 'G']
				]
			},
			{
				name: 'B · Mid power',
				ft: 100,
				away: false,
				pads: [
					['rod-1/4', 'J'],
					['rail-1010', 'J'],
					['rail-1010', 'J'],
					['open', 'J']
				]
			},
			{
				name: 'C · High power',
				ft: 200,
				away: false,
				pads: [
					['rail-1010', 'K'],
					['rail-1515', 'K'],
					['rail-1515', 'K'],
					['open', 'K']
				]
			},
			{
				name: 'D · Away cell',
				ft: 500,
				away: true,
				pads: [
					['rail-1515', 'M'],
					['rail-1515', 'M'],
					['open', 'M']
				]
			}
		];
		layout.forEach((rack, i) => {
			const saved = saveRack({ name: rack.name, distanceFt: rack.ft, awayCell: rack.away, sort: i });
			const letter = rack.name[0];
			rack.pads.forEach(([launcher, maxClass], j) =>
				savePad({ rackId: saved.id, label: `${letter}${j + 1}`, launcher, maxClass, enabled: true, sort: j })
			);
		});
	});
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */

interface Personal {
	flyerName: string;
	flyerOrg: CardInput['flyerOrg'];
	memberNo: string;
	rocketName: string;
	color: string;
	notes: string;
}

function rowToCard(r: Row): Card {
	const p = (r.personal ? JSON.parse(String(r.personal)) : {}) as Partial<Personal>;
	return {
		id: String(r.id),
		launchId: Number(r.launch_id),
		status: r.status as CardStatus,
		source: r.source as Card['source'],
		createdAt: String(r.created_at),
		updatedAt: String(r.updated_at),
		flyerName: p.flyerName ?? '',
		flyerOrg: p.flyerOrg ?? 'none',
		memberNo: p.memberNo ?? '',
		rocketName: p.rocketName ?? '',
		color: p.color ?? '',
		notes: p.notes ?? '',
		certLevel: Number(r.cert_level) as CertLevel,
		junior: Boolean(r.junior),
		kit: (r.kit as string) ?? '',
		lengthMm: (r.length_mm as number) ?? null,
		diameterMm: (r.diameter_mm as number) ?? null,
		massG: (r.mass_g as number) ?? null,
		recovery: r.recovery as Card['recovery'],
		launcher: r.launcher as Card['launcher'],
		motors: JSON.parse(String(r.motors)) as MotorEntry[],
		stages: Number(r.stages),
		firstFlight: Boolean(r.first_flight),
		headsUp: Boolean(r.heads_up),
		certAttempt: Number(r.cert_attempt) as CertLevel,
		totalImpulse: Number(r.total_impulse),
		impulseExact: Boolean(r.impulse_exact),
		motorClass: r.motor_class as MotorClass,
		rsoName: (r.rso_name as string) ?? null,
		rsoSignature: (r.rso_signature as string) ?? null,
		rsoChecklist: r.rso_checklist ? (JSON.parse(String(r.rso_checklist)) as RsoChecklist) : null,
		rsoAt: (r.rso_at as string) ?? null,
		rsoReason: (r.rso_reason as string) ?? null,
		verifiedCert: r.verified_cert == null ? null : (Number(r.verified_cert) as CertLevel),
		wasRejected: Boolean(r.rejected),
		padId: r.pad_id == null ? null : Number(r.pad_id),
		padLabel: (r.pad_label as string) ?? null,
		rackedAt: (r.racked_at as string) ?? null,
		calledAt: (r.called_at as string) ?? null,
		misfires: Number(r.misfires),
		launchedAt: (r.launched_at as string) ?? null,
		outcome: (r.outcome as Outcome) ?? null,
		outcomeNote: (r.outcome_note as string) ?? null,
		certResult: (r.cert_result as Card['certResult']) ?? null,
		purged: Boolean(r.purged)
	};
}

function flyerKey(salt: string | null, card: CardInput): string | null {
	if (!salt) return null;
	const identity =
		card.memberNo && card.flyerOrg !== 'none'
			? `${card.flyerOrg}:${card.memberNo.toLowerCase()}`
			: `name:${card.flyerName.toLowerCase().replace(/\s+/g, ' ').trim()}`;
	return createHmac('sha256', salt).update(identity).digest('hex').slice(0, 16);
}

function cardColumns(input: CardInput, salt: string | null) {
	const imp = installedImpulse(input.motors);
	const personal: Personal = {
		flyerName: input.flyerName,
		flyerOrg: input.flyerOrg,
		memberNo: input.memberNo,
		rocketName: input.rocketName,
		color: input.color,
		notes: input.notes
	};
	return {
		personal: JSON.stringify(personal),
		flyer_key: flyerKey(salt, input),
		motors: JSON.stringify(input.motors),
		motor_class: imp.motorClass,
		total_impulse: imp.total,
		impulse_exact: imp.exact ? 1 : 0,
		motor_count: imp.motorCount,
		stages: input.stages,
		length_mm: input.lengthMm,
		diameter_mm: input.diameterMm,
		mass_g: input.massG,
		recovery: input.recovery,
		launcher: input.launcher,
		kit: input.kit || null,
		cert_level: input.certLevel,
		cert_attempt: input.certAttempt,
		junior: input.junior ? 1 : 0,
		first_flight: input.firstFlight ? 1 : 0,
		heads_up: input.headsUp ? 1 : 0
	};
}

function launchSalt(launchId: number): string | null {
	const r = db().prepare(`SELECT salt FROM launches WHERE id = ?`).get(launchId) as Row | undefined;
	return (r?.salt as string) ?? null;
}

export function getCard(id: string): Card | null {
	const code = normalizeCode(id);
	if (!code) return null;
	const r = db().prepare(`SELECT * FROM cards WHERE id = ?`).get(code) as Row | undefined;
	return r ? rowToCard(r) : null;
}

function requireCard(id: string): Card {
	const card = getCard(id);
	if (!card) throw new RepoError('No card with that code.', 404);
	return card;
}

function requireOpenLaunch(): Launch {
	const launch = currentLaunch();
	if (!launch) throw new RepoError('No launch is open. An officer can open one in Settings.', 409);
	return launch;
}

export function createCard(input: CardInput, opts: { source: Card['source']; id?: string } = { source: 'prep' }): Card {
	return tx(db(), () => {
		const launch = requireOpenLaunch();
		let id = opts.id ? normalizeCode(opts.id) : null;
		if (opts.id && !id) throw new RepoError('That is not a valid card code.');
		if (id && getCard(id)) throw new RepoError('That card code is already in use.', 409);
		while (!id || getCard(id)) id = newCardCode();
		const cols = cardColumns(input, launchSalt(launch.id));
		const t = now();
		const names = Object.keys(cols);
		db()
			.prepare(
				`INSERT INTO cards (id, launch_id, status, source, created_at, updated_at, ${names.join(', ')})
				 VALUES (?, ?, 'submitted', ?, ?, ?, ${names.map(() => '?').join(', ')})`
			)
			.run(id, launch.id, opts.source, t, t, ...Object.values(cols));
		logActivity(launch.id, id, 'card', `Card ${id} submitted (${cols.motor_class})`);
		return requireCard(id);
	});
}

/** Change what a card says. An approved card goes back to the RSO. */
export function updateCard(id: string, input: CardInput): Card {
	return tx(db(), () => {
		const card = requireCard(id);
		if (!['submitted', 'rejected', 'approved'].includes(card.status))
			throw new RepoError('This card is on a pad or finished and can no longer be edited.', 409);
		const cols = cardColumns(input, launchSalt(card.launchId));
		const sets = Object.keys(cols).map((k) => `${k} = ?`);
		db()
			.prepare(
				`UPDATE cards SET ${sets.join(', ')}, status = 'submitted', rso_at = NULL, rso_checklist = NULL,
				 rso_signature = NULL, updated_at = ? WHERE id = ?`
			)
			.run(...Object.values(cols), now(), card.id);
		logActivity(card.launchId, card.id, 'card', `Card ${card.id} edited and resubmitted`);
		return requireCard(card.id);
	});
}

export type ImportResult =
	{ kind: 'created'; card: Card } | { kind: 'updated'; card: Card } | { kind: 'existing'; card: Card };

/** Bring in a card scanned from a QR code. Re-scans are harmless. */
export function importCard(id: string, input: CardInput): ImportResult {
	return tx(db(), () => {
		const existing = getCard(id);
		if (!existing) return { kind: 'created', card: createCard(input, { source: 'home', id }) };
		const launch = currentLaunch();
		if (!launch || existing.launchId !== launch.id)
			throw new RepoError('This card was used at an earlier launch. Print a fresh card for today.', 409);
		if (existing.status === 'submitted' || existing.status === 'rejected') {
			const same = JSON.stringify(cardColumns(input, null)) === JSON.stringify(cardColumns(existing, null));
			if (!same) return { kind: 'updated', card: updateCard(id, input) };
		}
		return { kind: 'existing', card: existing };
	});
}

export function listCards(launchId: number, status?: CardStatus[]): Card[] {
	const rows = status?.length
		? (db()
				.prepare(
					`SELECT * FROM cards WHERE launch_id = ? AND status IN (${status.map(() => '?').join(',')}) ORDER BY created_at`
				)
				.all(launchId, ...status) as Row[])
		: (db().prepare(`SELECT * FROM cards WHERE launch_id = ? ORDER BY created_at`).all(launchId) as Row[]);
	return rows.map(rowToCard);
}

export function statusCounts(launchId: number): Record<CardStatus, number> {
	const out: Record<CardStatus, number> = { submitted: 0, approved: 0, rejected: 0, racked: 0, flown: 0, scrubbed: 0 };
	for (const r of db()
		.prepare(`SELECT status, COUNT(*) AS n FROM cards WHERE launch_id = ? GROUP BY status`)
		.all(launchId) as Row[]) {
		out[r.status as CardStatus] = Number(r.n);
	}
	return out;
}

export interface Inspection {
	decision: 'approve' | 'reject';
	rsoName: string;
	signature: string | null;
	checklist: RsoChecklist | null;
	verifiedCert: CertLevel | null;
	reason: string;
}

export function inspectCard(id: string, ins: Inspection): Card {
	return tx(db(), () => {
		const card = requireCard(id);
		if (!['submitted', 'rejected', 'approved'].includes(card.status))
			throw new RepoError('This card has already gone to the pads.', 409);
		const t = now();
		if (ins.decision === 'approve') {
			db()
				.prepare(
					`UPDATE cards SET status = 'approved', rso_name = ?, rso_signature = ?, rso_checklist = ?, rso_at = ?,
					 verified_cert = ?, rso_reason = NULLIF(?, ''), updated_at = ? WHERE id = ?`
				)
				.run(ins.rsoName, ins.signature, JSON.stringify(ins.checklist), t, ins.verifiedCert, ins.reason, t, card.id);
			logActivity(card.launchId, card.id, 'rso', `Card ${card.id} passed safety check`);
		} else {
			db()
				.prepare(
					`UPDATE cards SET status = 'rejected', rejected = 1, rso_name = ?, rso_signature = ?, rso_checklist = ?,
					 rso_at = ?, verified_cert = ?, rso_reason = ?, updated_at = ? WHERE id = ?`
				)
				.run(ins.rsoName, ins.signature, JSON.stringify(ins.checklist), t, ins.verifiedCert, ins.reason, t, card.id);
			logActivity(card.launchId, card.id, 'rso', `Card ${card.id} sent back by RSO`);
		}
		return requireCard(card.id);
	});
}

export function rackCard(id: string, padId: number): Card {
	return tx(db(), () => {
		const card = requireCard(id);
		if (card.status !== 'approved' && card.status !== 'racked')
			throw new RepoError('Only cards that passed the safety check can go on a pad.', 409);
		const pad = db().prepare(`SELECT * FROM pads WHERE id = ?`).get(padId) as Row | undefined;
		if (!pad) throw new RepoError('No such pad.', 404);
		if (!pad.enabled) throw new RepoError(`Pad ${pad.label} is out of service.`, 409);
		const holder = db()
			.prepare(`SELECT id FROM cards WHERE pad_id = ? AND status = 'racked' AND id <> ?`)
			.get(padId, card.id) as Row | undefined;
		if (holder) throw new RepoError(`Pad ${pad.label} already has a rocket on it.`, 409);
		db()
			.prepare(
				`UPDATE cards SET status = 'racked', pad_id = ?, pad_label = ?, racked_at = ?, called_at = NULL, updated_at = ? WHERE id = ?`
			)
			.run(padId, String(pad.label), now(), now(), card.id);
		logActivity(card.launchId, card.id, 'pad', `Card ${card.id} on pad ${pad.label}`);
		return requireCard(card.id);
	});
}

export function unrackCard(id: string): Card {
	return tx(db(), () => {
		const card = requireCard(id);
		if (card.status !== 'racked') throw new RepoError('This card is not on a pad.', 409);
		db()
			.prepare(
				`UPDATE cards SET status = 'approved', pad_id = NULL, pad_label = NULL, racked_at = NULL, called_at = NULL, updated_at = ? WHERE id = ?`
			)
			.run(now(), card.id);
		logActivity(card.launchId, card.id, 'pad', `Card ${card.id} taken off pad ${card.padLabel}`);
		return requireCard(card.id);
	});
}

export function markCalled(id: string): Card {
	const card = requireCard(id);
	if (card.status !== 'racked') throw new RepoError('Only racked flights can be called.', 409);
	db().prepare(`UPDATE cards SET called_at = ?, updated_at = ? WHERE id = ?`).run(now(), now(), card.id);
	logActivity(card.launchId, card.id, 'call', `Pad ${card.padLabel} called`);
	return requireCard(card.id);
}

export function recordMisfire(id: string): Card {
	const card = requireCard(id);
	if (card.status !== 'racked') throw new RepoError('Only racked flights can misfire.', 409);
	db().prepare(`UPDATE cards SET misfires = misfires + 1, updated_at = ? WHERE id = ?`).run(now(), card.id);
	logActivity(card.launchId, card.id, 'misfire', `Misfire on pad ${card.padLabel}`);
	return requireCard(card.id);
}

export function recordLaunch(id: string, outcome: Outcome, note: string): Card {
	return tx(db(), () => {
		const card = requireCard(id);
		if (card.status !== 'racked') throw new RepoError('Only racked flights can be launched.', 409);
		const t = now();
		db()
			.prepare(
				`UPDATE cards SET status = 'flown', launched_at = ?, outcome = ?, outcome_note = NULLIF(?, ''), pad_id = NULL, updated_at = ? WHERE id = ?`
			)
			.run(t, outcome, note, t, card.id);
		logActivity(card.launchId, card.id, 'flight', `Pad ${card.padLabel} flew: ${outcome}`);
		return requireCard(card.id);
	});
}

/** Correct the outcome of a flight after the fact. */
export function setOutcome(id: string, outcome: Outcome, note: string): Card {
	const card = requireCard(id);
	if (card.status !== 'flown') throw new RepoError('This card has not flown.', 409);
	db()
		.prepare(`UPDATE cards SET outcome = ?, outcome_note = NULLIF(?, ''), updated_at = ? WHERE id = ?`)
		.run(outcome, note, now(), card.id);
	return requireCard(card.id);
}

export function scrubCard(id: string, note: string): Card {
	return tx(db(), () => {
		const card = requireCard(id);
		if (card.status === 'flown' || card.status === 'scrubbed')
			throw new RepoError('This card is already finished.', 409);
		db()
			.prepare(
				`UPDATE cards SET status = 'scrubbed', pad_id = NULL, outcome_note = NULLIF(?, ''), updated_at = ? WHERE id = ?`
			)
			.run(note, now(), card.id);
		logActivity(card.launchId, card.id, 'scrub', `Card ${card.id} scrubbed`);
		return requireCard(card.id);
	});
}

export function restoreCard(id: string): Card {
	const card = requireCard(id);
	if (card.status !== 'scrubbed') throw new RepoError('Only scrubbed cards can be restored.', 409);
	const status = card.rsoAt && !card.rsoReason ? 'approved' : 'submitted';
	db()
		.prepare(`UPDATE cards SET status = ?, pad_label = NULL, updated_at = ? WHERE id = ?`)
		.run(status, now(), card.id);
	logActivity(card.launchId, card.id, 'card', `Card ${card.id} restored`);
	return requireCard(card.id);
}

export function setCertResult(id: string, result: 'pass' | 'fail' | null): Card {
	const card = requireCard(id);
	if (card.certAttempt === 0) throw new RepoError('This card is not a certification attempt.', 409);
	db().prepare(`UPDATE cards SET cert_result = ?, updated_at = ? WHERE id = ?`).run(result, now(), card.id);
	logActivity(card.launchId, card.id, 'cert', `Level ${card.certAttempt} certification ${result ?? 'cleared'}`);
	return requireCard(card.id);
}

/* ------------------------------------------------------------------ */
/* Activity                                                            */

export interface Activity {
	id: number;
	cardId: string | null;
	at: string;
	kind: string;
	detail: string;
}

/** Activity details must never contain personal data: they survive the purge. */
export function logActivity(launchId: number | null, cardId: string | null, kind: string, detail: string): void {
	db()
		.prepare(`INSERT INTO activity (launch_id, card_id, at, kind, detail) VALUES (?, ?, ?, ?, ?)`)
		.run(launchId, cardId, now(), kind, detail);
}

export function recentActivity(launchId: number, limit = 20): Activity[] {
	return (
		db().prepare(`SELECT * FROM activity WHERE launch_id = ? ORDER BY id DESC LIMIT ?`).all(launchId, limit) as Row[]
	).map((r) => ({
		id: Number(r.id),
		cardId: (r.card_id as string) ?? null,
		at: String(r.at),
		kind: String(r.kind),
		detail: String(r.detail)
	}));
}

/* ------------------------------------------------------------------ */
/* Statistics and retention                                            */

export function flightRows(launchId: number | null): FlightRow[] {
	const rows = (
		launchId == null
			? db().prepare(`SELECT * FROM cards ORDER BY created_at`).all()
			: db().prepare(`SELECT * FROM cards WHERE launch_id = ? ORDER BY created_at`).all(launchId)
	) as Row[];
	return rows.map((r) => ({
		status: r.status as CardStatus,
		motorClass: isMotorClass(r.motor_class) ? r.motor_class : 'A',
		totalImpulse: Number(r.total_impulse),
		impulseExact: Boolean(r.impulse_exact),
		motorCount: Number(r.motor_count),
		stages: Number(r.stages),
		massG: (r.mass_g as number) ?? null,
		recovery: String(r.recovery),
		kit: (r.kit as string) ?? null,
		padLabel: (r.pad_label as string) ?? null,
		launchedAt: (r.launched_at as string) ?? null,
		outcome: (r.outcome as Outcome) ?? null,
		misfires: Number(r.misfires),
		certAttempt: Number(r.cert_attempt) as CertLevel,
		certResult: (r.cert_result as FlightRow['certResult']) ?? null,
		junior: Boolean(r.junior),
		firstFlight: Boolean(r.first_flight),
		flyerKey: (r.flyer_key as string) ?? null,
		rejected: Boolean(r.rejected)
	}));
}

/**
 * Remove personal data from one launch: flyer names, membership numbers,
 * rocket names, notes, RSO names and signatures, and the key that links
 * pseudonymous flyer counts to people. Flight statistics remain.
 */
export function purgeLaunch(id: number): number {
	const changed = tx(db(), () => {
		const res = db()
			.prepare(
				`UPDATE cards SET personal = NULL, rso_name = NULL, rso_signature = NULL, rso_reason = NULL,
				 outcome_note = NULL, purged = 1 WHERE launch_id = ?`
			)
			.run(id);
		db().prepare(`UPDATE launches SET salt = NULL, purged_at = ? WHERE id = ?`).run(now(), id);
		logActivity(id, null, 'purge', `Personal data purged from ${res.changes} cards`);
		return Number(res.changes);
	});
	// Make sure the old pages do not linger in the write-ahead log.
	try {
		db().exec('PRAGMA wal_checkpoint(TRUNCATE)');
	} catch {
		/* in-memory databases have no WAL */
	}
	return changed;
}

/** Purge every closed launch whose retention period has passed. */
export function purgeDue(retentionDays: number | null, at = new Date()): number[] {
	if (retentionDays == null) return [];
	const cutoff = new Date(at.getTime() - retentionDays * 86_400_000).toISOString();
	const due = db()
		.prepare(`SELECT id FROM launches WHERE closed_at IS NOT NULL AND purged_at IS NULL AND closed_at <= ?`)
		.all(cutoff) as Row[];
	return due.map((r) => {
		purgeLaunch(Number(r.id));
		return Number(r.id);
	});
}
