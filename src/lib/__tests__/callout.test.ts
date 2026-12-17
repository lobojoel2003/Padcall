import { describe, expect, it } from 'vitest';
import { buildCall } from '../callout';
import { emptyCard } from '../card';
import type { CardInput } from '../types';

const base: CardInput = {
	...emptyCard(),
	flyerName: 'Ada Lovelace',
	rocketName: 'Big Red',
	kit: 'Madcow DX3',
	motors: [{ designation: 'H128W-14A', count: 1 }],
	recovery: 'dual-deploy'
};

describe('buildCall', () => {
	it('writes a readable call', () => {
		const call = buildCall(base, 'C2');
		expect(call.text).toBe(
			'On pad C2, Ada Lovelace with “Big Red” (Madcow DX3), on an H128W-14A. Dual deploy recovery.'
		);
		expect(call.speech).toBe(
			'On pad C2, Ada Lovelace with Big Red, on an H 128 White Lightning. Dual deploy recovery.'
		);
	});

	it('announces heads-up, first flights and cert attempts', () => {
		const call = buildCall({ ...base, headsUp: true, firstFlight: true, certAttempt: 1 }, 'B4');
		expect(call.speech.startsWith('Heads up flight! On pad B4,')).toBe(true);
		expect(call.speech).toContain('This is a first flight.');
		expect(call.speech).toContain('This is a Level 1 certification attempt.');
	});

	it('describes clusters and stages', () => {
		const cluster = buildCall({ ...base, motors: [{ designation: 'C6-5', count: 3 }], recovery: 'parachute' }, 'A1');
		expect(cluster.speech).toContain('on a cluster of three C 6s');
		const staged = buildCall(
			{
				...base,
				stages: 2,
				motors: [
					{ designation: 'C6-0', count: 1 },
					{ designation: 'B6-4', count: 1 }
				],
				recovery: 'parachute'
			},
			'A2'
		);
		expect(staged.text).toContain('a 2-stage flight, on a C6-0 and a B6-4');
	});

	it('can use first names only', () => {
		expect(buildCall(base, 'C2', { useFirstName: true }).speech).toContain('Ada with Big Red');
	});
});
