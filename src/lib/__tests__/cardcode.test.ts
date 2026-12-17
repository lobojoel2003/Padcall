import { describe, expect, it } from 'vitest';
import {
	cardUrl,
	decodePayload,
	encodeCard,
	formatCode,
	fromBase32,
	newCardCode,
	normalizeCode,
	toBase32
} from '../cardcode';
import { emptyCard } from '../card';
import type { CardInput } from '../types';

const card: CardInput = {
	...emptyCard(),
	flyerName: 'Zoë Ørsted',
	flyerOrg: 'TRA',
	memberNo: '12345',
	certLevel: 2,
	rocketName: 'Thunder “Bolt”',
	kit: 'Wildman Jart',
	color: 'red/white',
	lengthMm: 1828.8,
	diameterMm: 98,
	massG: 4536,
	recovery: 'dual-deploy',
	launcher: 'rail-1515',
	motors: [{ designation: 'K550W-L', count: 1, impulse: 1500 }],
	firstFlight: true,
	headsUp: true,
	notes: 'Altimeter beeps 3x'
};

describe('card codes', () => {
	it('generates six unambiguous characters', () => {
		const code = newCardCode();
		expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{6}$/);
	});

	it('normalises typed codes', () => {
		expect(normalizeCode('k7q-4m2')).toBe('K7Q4M2');
		expect(normalizeCode('OIL-123')).toBe('011123');
		expect(normalizeCode('ABC')).toBeNull();
		expect(formatCode('K7Q4M2')).toBe('K7Q-4M2');
	});
});

describe('base32', () => {
	it('round-trips arbitrary bytes', () => {
		for (let n = 0; n < 40; n++) {
			const bytes = new Uint8Array(n).map((_, i) => (i * 37 + n) & 255);
			expect(fromBase32(toBase32(bytes))).toEqual(bytes);
		}
		expect(toBase32(new TextEncoder().encode('foobar'))).toBe('MZXW6YTBOI');
	});
});

describe('payloads', () => {
	it('round-trips a full card through a URL', () => {
		const payload = encodeCard('K7Q4M2', card);
		const decoded = decodePayload(cardUrl('http://padcall.local/', payload));
		expect(decoded).toEqual({ kind: 'card', id: 'K7Q4M2', card: { ...card, lengthMm: 1829 } });
	});

	it('stays small enough for an easy scan', () => {
		const payload = encodeCard('K7Q4M2', card);
		expect(payload).toMatch(/^1\.[A-Z2-7]+$/);
		expect(cardUrl('http://padcall.local', payload).length).toBeLessThan(500);
	});

	it('decodes blank-card and typed codes', () => {
		expect(decodePayload('http://padcall.local/s#id.K7Q4M2')).toEqual({ kind: 'blank', id: 'K7Q4M2' });
		expect(decodePayload('k7q 4m2')).toEqual({ kind: 'blank', id: 'K7Q4M2' });
	});

	it('rejects junk', () => {
		expect(decodePayload('1.not-base64!!')).toBeNull();
		expect(decodePayload('hello world')).toBeNull();
		expect(decodePayload('1.' + toBase32(new TextEncoder().encode('{"i":"bad"}')))).toBeNull();
		expect(decodePayload('1.AAAA')).toBeNull();
	});
});
