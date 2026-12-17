/**
 * Card codes and QR payloads.
 *
 * Every card has a six-character code (Crockford base32, printed as XXX-XXX)
 * that the RSO can type if a QR code will not scan. The QR code carries the
 * whole card, so a card printed at home can be imported at the field with no
 * network connection between the two.
 *
 * Payload forms (the text after `#` in the QR URL):
 *   `1.<base32 JSON>`     a complete card
 *   `id.<CODE>`           a pre-printed blank paper card
 */
import type { MotorEntry } from './motors';
import type { CardInput, CertLevel, Launcher, MemberOrg, Recovery } from './types';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function newCardCode(random: (n: number) => Uint8Array = defaultRandom): string {
	const bytes = random(6);
	let out = '';
	for (let i = 0; i < 6; i++) out += ALPHABET[bytes[i] & 31];
	return out;
}

function defaultRandom(n: number): Uint8Array {
	const bytes = new Uint8Array(n);
	globalThis.crypto.getRandomValues(bytes);
	return bytes;
}

/** Normalise user-typed codes: case, dashes, and look-alike letters. */
export function normalizeCode(raw: string): string | null {
	const cleaned = raw.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
	if (cleaned.length !== 6) return null;
	for (const ch of cleaned) if (!ALPHABET.includes(ch)) return null;
	return cleaned;
}

export function formatCode(code: string): string {
	return code.length === 6 ? `${code.slice(0, 3)}-${code.slice(3)}` : code;
}

/* ------------------------------------------------------------------ */

/*
 * Payloads use RFC 4648 base32 (upper case, no padding). Upper-case letters
 * and digits let the QR encoder use its compact alphanumeric mode, which
 * gives a smaller, easier-to-scan code than base64 in byte mode.
 */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function toBase32(bytes: Uint8Array): string {
	let bits = 0;
	let value = 0;
	let out = '';
	for (const b of bytes) {
		value = ((value << 8) | b) & 0xffff;
		bits += 8;
		while (bits >= 5) {
			out += B32[(value >>> (bits - 5)) & 31];
			bits -= 5;
		}
	}
	if (bits > 0) out += B32[(value << (5 - bits)) & 31];
	return out;
}

export function fromBase32(s: string): Uint8Array {
	const clean = s.toUpperCase().replace(/=+$/, '');
	const out: number[] = [];
	let bits = 0;
	let value = 0;
	for (const ch of clean) {
		const v = B32.indexOf(ch);
		if (v < 0) throw new Error('invalid base32');
		value = ((value << 5) | v) & 0xffff;
		bits += 5;
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 255);
			bits -= 8;
		}
	}
	return new Uint8Array(out);
}

const RECOVERY_CODES: Recovery[] = ['parachute', 'streamer', 'dual-deploy', 'tumble', 'glide', 'helicopter', 'other'];
const LAUNCHER_CODES: Launcher[] = ['rod-1/8', 'rod-3/16', 'rod-1/4', 'rail-1010', 'rail-1515', 'own'];
const ORG_CODES: MemberOrg[] = ['NAR', 'TRA', 'other', 'none'];

/** Compact wire form. Short keys keep the QR code small enough to scan easily. */
interface Wire {
	i: string; // id
	n: string; // flyer name
	o: number; // org
	m?: string; // member no
	c: number; // cert level
	j?: 1; // junior
	r: string; // rocket name
	k?: string; // kit
	co?: string; // colour
	l?: number; // length mm
	d?: number; // diameter mm
	g?: number; // mass g
	rc: number; // recovery
	la: number; // launcher
	mo: [string, number, number?][]; // motors
	s?: number; // stages
	f?: 1; // first flight
	h?: 1; // heads up
	a?: number; // cert attempt
	no?: string; // notes
}

export interface CardPayload {
	id: string;
	card: CardInput;
}

export function encodeCard(id: string, card: CardInput): string {
	const w: Wire = {
		i: id,
		n: card.flyerName,
		o: Math.max(0, ORG_CODES.indexOf(card.flyerOrg)),
		c: card.certLevel,
		r: card.rocketName,
		rc: Math.max(0, RECOVERY_CODES.indexOf(card.recovery)),
		la: Math.max(0, LAUNCHER_CODES.indexOf(card.launcher)),
		mo: card.motors.map((m) => (m.impulse ? [m.designation, m.count, m.impulse] : [m.designation, m.count]))
	};
	if (card.memberNo) w.m = card.memberNo;
	if (card.junior) w.j = 1;
	if (card.kit) w.k = card.kit;
	if (card.color) w.co = card.color;
	if (card.lengthMm) w.l = Math.round(card.lengthMm);
	if (card.diameterMm) w.d = Math.round(card.diameterMm * 10) / 10;
	if (card.massG) w.g = Math.round(card.massG);
	if (card.stages > 1) w.s = card.stages;
	if (card.firstFlight) w.f = 1;
	if (card.headsUp) w.h = 1;
	if (card.certAttempt) w.a = card.certAttempt;
	if (card.notes) w.no = card.notes;
	return '1.' + toBase32(new TextEncoder().encode(JSON.stringify(w)));
}

function str(v: unknown, max: number): string {
	return typeof v === 'string' ? v.slice(0, max) : '';
}

function num(v: unknown): number | null {
	return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

function level(v: unknown): CertLevel {
	return v === 1 || v === 2 || v === 3 ? v : 0;
}

export type DecodedPayload = { kind: 'card'; id: string; card: CardInput } | { kind: 'blank'; id: string };

/**
 * Decode a scanned QR text. Accepts a bare payload, a URL whose fragment is
 * a payload, or a typed card code. Returns null for anything else.
 */
export function decodePayload(raw: string): DecodedPayload | null {
	let text = raw.trim();
	const hash = text.indexOf('#');
	if (hash >= 0) text = text.slice(hash + 1);
	try {
		text = decodeURIComponent(text);
	} catch {
		/* keep as is */
	}

	if (text.startsWith('id.')) {
		const id = normalizeCode(text.slice(3));
		return id ? { kind: 'blank', id } : null;
	}

	if (!text.startsWith('1.')) {
		const id = normalizeCode(text);
		return id ? { kind: 'blank', id } : null;
	}

	let w: Partial<Wire>;
	try {
		w = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(fromBase32(text.slice(2))));
	} catch {
		return null;
	}
	const id = typeof w.i === 'string' ? normalizeCode(w.i) : null;
	if (!id || !Array.isArray(w.mo)) return null;

	const motors: MotorEntry[] = w.mo
		.filter((m): m is [string, number, number?] => Array.isArray(m) && typeof m[0] === 'string')
		.slice(0, 8)
		.map(([designation, count, impulse]) => ({
			designation: designation.slice(0, 24),
			count: Math.min(9, Math.max(1, Math.floor(Number(count) || 1))),
			impulse: num(impulse)
		}));

	const card: CardInput = {
		flyerName: str(w.n, 80),
		flyerOrg: ORG_CODES[w.o ?? 3] ?? 'none',
		memberNo: str(w.m, 20),
		certLevel: level(w.c),
		junior: w.j === 1,
		rocketName: str(w.r, 60),
		kit: str(w.k, 60),
		color: str(w.co, 40),
		lengthMm: num(w.l),
		diameterMm: num(w.d),
		massG: num(w.g),
		recovery: RECOVERY_CODES[w.rc ?? 0] ?? 'parachute',
		launcher: LAUNCHER_CODES[w.la ?? 0] ?? 'rod-1/8',
		motors,
		stages: Math.min(3, Math.max(1, Math.floor(Number(w.s) || 1))),
		firstFlight: w.f === 1,
		headsUp: w.h === 1,
		certAttempt: level(w.a),
		notes: str(w.no, 200)
	};
	return { kind: 'card', id, card };
}

/** The URL encoded in a card's QR code. */
export function cardUrl(fieldUrl: string, payload: string): string {
	return `${fieldUrl.replace(/\/+$/, '')}/s#${payload}`;
}
