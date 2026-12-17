import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Schema migrations, applied in order. `PRAGMA user_version` records how
 * many have run. Never edit a released migration: append a new one.
 */
const MIGRATIONS: string[] = [
	/* 1: initial schema */ `
	CREATE TABLE settings (
		key TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);

	CREATE TABLE launches (
		id INTEGER PRIMARY KEY,
		name TEXT NOT NULL,
		site TEXT NOT NULL DEFAULT '',
		date TEXT NOT NULL,
		waiver_ft INTEGER,
		opened_at TEXT NOT NULL,
		closed_at TEXT,
		purged_at TEXT,
		synced_at TEXT,
		range_status TEXT NOT NULL DEFAULT 'open',
		-- Per-launch key for pseudonymous flyer counts. Deleted by the purge,
		-- after which flyer keys can no longer be linked to names.
		salt TEXT
	);

	CREATE TABLE racks (
		id INTEGER PRIMARY KEY,
		name TEXT NOT NULL,
		distance_ft INTEGER NOT NULL,
		away_cell INTEGER NOT NULL DEFAULT 0,
		sort INTEGER NOT NULL DEFAULT 0
	);

	CREATE TABLE pads (
		id INTEGER PRIMARY KEY,
		rack_id INTEGER NOT NULL REFERENCES racks(id) ON DELETE CASCADE,
		label TEXT NOT NULL UNIQUE COLLATE NOCASE,
		launcher TEXT NOT NULL,
		max_class TEXT NOT NULL,
		enabled INTEGER NOT NULL DEFAULT 1,
		sort INTEGER NOT NULL DEFAULT 0
	);

	CREATE TABLE cards (
		id TEXT PRIMARY KEY,
		launch_id INTEGER NOT NULL REFERENCES launches(id) ON DELETE CASCADE,
		status TEXT NOT NULL,
		source TEXT NOT NULL,
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL,

		-- Personal data: removed by the retention purge.
		personal TEXT,
		rso_name TEXT,
		rso_signature TEXT,
		rso_reason TEXT,
		outcome_note TEXT,

		-- Anonymous flight data: kept for statistics.
		flyer_key TEXT,
		motors TEXT NOT NULL,
		motor_class TEXT NOT NULL,
		total_impulse REAL NOT NULL,
		impulse_exact INTEGER NOT NULL,
		motor_count INTEGER NOT NULL,
		stages INTEGER NOT NULL,
		length_mm REAL,
		diameter_mm REAL,
		mass_g REAL,
		recovery TEXT NOT NULL,
		launcher TEXT NOT NULL,
		kit TEXT,
		cert_level INTEGER NOT NULL,
		cert_attempt INTEGER NOT NULL,
		junior INTEGER NOT NULL,
		first_flight INTEGER NOT NULL,
		heads_up INTEGER NOT NULL,
		rso_checklist TEXT,
		rso_at TEXT,
		verified_cert INTEGER,
		rejected INTEGER NOT NULL DEFAULT 0,
		pad_id INTEGER REFERENCES pads(id) ON DELETE SET NULL,
		pad_label TEXT,
		racked_at TEXT,
		called_at TEXT,
		misfires INTEGER NOT NULL DEFAULT 0,
		launched_at TEXT,
		outcome TEXT,
		cert_result TEXT,
		purged INTEGER NOT NULL DEFAULT 0
	);
	CREATE INDEX cards_launch_status ON cards(launch_id, status);
	CREATE UNIQUE INDEX cards_one_per_pad ON cards(pad_id) WHERE status = 'racked';

	CREATE TABLE activity (
		id INTEGER PRIMARY KEY,
		launch_id INTEGER REFERENCES launches(id) ON DELETE CASCADE,
		card_id TEXT,
		at TEXT NOT NULL,
		kind TEXT NOT NULL,
		detail TEXT NOT NULL DEFAULT ''
	);
	CREATE INDEX activity_launch ON activity(launch_id, id);
	`
];

export type Db = DatabaseSync;

export function migrate(db: Db): number {
	const row = db.prepare('PRAGMA user_version').get() as { user_version: number };
	let version = row.user_version;
	while (version < MIGRATIONS.length) {
		db.exec('BEGIN');
		try {
			db.exec(MIGRATIONS[version]);
			version++;
			db.exec(`PRAGMA user_version = ${version}`);
			db.exec('COMMIT');
		} catch (e) {
			db.exec('ROLLBACK');
			throw e;
		}
	}
	return version;
}

export function openDb(path: string): Db {
	if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
	const db = new DatabaseSync(path);
	db.exec('PRAGMA foreign_keys = ON');
	db.exec('PRAGMA busy_timeout = 5000');
	// Overwrite deleted content so purged personal data does not linger in free pages.
	db.exec('PRAGMA secure_delete = ON');
	if (path !== ':memory:') {
		db.exec('PRAGMA journal_mode = WAL');
		db.exec('PRAGMA synchronous = NORMAL');
	}
	migrate(db);
	return db;
}

let shared: Db | null = null;

/** The app database, opened on first use. Path from PADCALL_DB. */
export function db(): Db {
	shared ??= openDb(process.env.PADCALL_DB || 'data/padcall.db');
	return shared;
}

/** Replace the shared database (tests). */
export function useDb(next: Db | null): void {
	shared = next;
}

/** Run `fn` in a transaction on `conn`. Nested calls join the outer one. */
export function tx<T>(conn: Db, fn: () => T): T {
	if (conn.isTransaction) return fn();
	conn.exec('BEGIN IMMEDIATE');
	try {
		const out = fn();
		conn.exec('COMMIT');
		return out;
	} catch (e) {
		conn.exec('ROLLBACK');
		throw e;
	}
}
