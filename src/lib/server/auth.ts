import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { getSecret, setSecret } from './repo';

/**
 * Officer access. Flyers can fill in and print cards without signing in;
 * RSO, LCO and settings pages need the club's officer PIN once one is set.
 * Sessions are signed cookies that last a launch day.
 */
export const SESSION_COOKIE = 'padcall_officer';
export const SESSION_HOURS = 14;

function sessionSecret(): string {
	let secret = getSecret('sessionSecret');
	if (!secret) {
		secret = randomBytes(32).toString('hex');
		setSecret('sessionSecret', secret);
	}
	return secret;
}

export function hasPin(): boolean {
	return getSecret('officerPin') !== null;
}

export function validPinFormat(pin: string): boolean {
	return /^\d{4,12}$/.test(pin);
}

export function setPin(pin: string | null): void {
	if (pin === null) {
		setSecret('officerPin', null);
	} else {
		const salt = randomBytes(16);
		const hash = scryptSync(pin, salt, 32);
		setSecret('officerPin', `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`);
	}
	// Changing the PIN signs everyone out.
	setSecret('sessionSecret', randomBytes(32).toString('hex'));
}

export function checkPin(pin: string): boolean {
	const stored = getSecret('officerPin');
	if (!stored) return true;
	const [scheme, saltHex, hashHex] = stored.split(':');
	if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
	const expected = Buffer.from(hashHex, 'hex');
	const actual = scryptSync(pin, Buffer.from(saltHex, 'hex'), expected.length);
	return timingSafeEqual(expected, actual);
}

function sign(value: string): string {
	return createHmac('sha256', sessionSecret()).update(value).digest('base64url');
}

export function createSession(at = Date.now()): { token: string; maxAge: number } {
	const maxAge = SESSION_HOURS * 3600;
	const expires = String(at + maxAge * 1000);
	return { token: `${expires}.${sign(expires)}`, maxAge };
}

export function verifySession(token: string | undefined, at = Date.now()): boolean {
	if (!token) return false;
	const [expires, mac] = token.split('.');
	if (!expires || !mac || Number(expires) < at) return false;
	const expected = Buffer.from(sign(expires));
	const actual = Buffer.from(mac);
	return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/* Simple per-address throttle so a PIN cannot be guessed quickly. */
const attempts = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 5 * 60_000;
const MAX_ATTEMPTS = 8;

export function throttled(address: string, at = Date.now()): boolean {
	const entry = attempts.get(address);
	return Boolean(entry && entry.resetAt > at && entry.count >= MAX_ATTEMPTS);
}

export function recordFailure(address: string, at = Date.now()): void {
	const entry = attempts.get(address);
	if (!entry || entry.resetAt <= at) attempts.set(address, { count: 1, resetAt: at + WINDOW_MS });
	else entry.count++;
}

export function clearFailures(address: string): void {
	attempts.delete(address);
}
