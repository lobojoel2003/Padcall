import { beforeEach, describe, expect, it } from 'vitest';
import { openDb, useDb } from '../db';
import * as auth from '../auth';

beforeEach(() => useDb(openDb(':memory:')));

describe('officer PIN', () => {
	it('is open until a PIN is set', () => {
		expect(auth.hasPin()).toBe(false);
		expect(auth.checkPin('anything')).toBe(true);
	});

	it('checks the PIN', () => {
		auth.setPin('2468');
		expect(auth.hasPin()).toBe(true);
		expect(auth.checkPin('2468')).toBe(true);
		expect(auth.checkPin('1357')).toBe(false);
		expect(auth.validPinFormat('12')).toBe(false);
		expect(auth.validPinFormat('123456')).toBe(true);
	});
});

describe('sessions', () => {
	it('signs and expires sessions', () => {
		const { token } = auth.createSession(1_000);
		expect(auth.verifySession(token, 2_000)).toBe(true);
		expect(auth.verifySession(token, 1_000 + auth.SESSION_HOURS * 3600_000 + 1)).toBe(false);
		expect(auth.verifySession(token.replace(/.$/, 'x'), 2_000)).toBe(false);
		expect(auth.verifySession('123.abc', 0)).toBe(false);
		expect(auth.verifySession(undefined)).toBe(false);
	});

	it('signs everyone out when the PIN changes', () => {
		const { token } = auth.createSession();
		auth.setPin('2468');
		expect(auth.verifySession(token)).toBe(false);
	});
});

describe('throttle', () => {
	it('locks out after repeated failures', () => {
		for (let i = 0; i < 8; i++) auth.recordFailure('10.0.0.9', 0);
		expect(auth.throttled('10.0.0.9', 1)).toBe(true);
		expect(auth.throttled('10.0.0.9', 6 * 60_000)).toBe(false);
		auth.clearFailures('10.0.0.9');
		expect(auth.throttled('10.0.0.9', 1)).toBe(false);
	});
});
