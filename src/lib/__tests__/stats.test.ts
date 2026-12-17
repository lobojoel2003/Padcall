import { describe, expect, it } from 'vitest';
import { computeStats, impulseSummary, type FlightRow } from '../stats';

const row = (p: Partial<FlightRow>): FlightRow => ({
	status: 'flown',
	motorClass: 'C',
	totalImpulse: 10,
	impulseExact: true,
	motorCount: 1,
	stages: 1,
	massG: 50,
	recovery: 'parachute',
	kit: null,
	padLabel: 'A1',
	launchedAt: '2026-06-06T15:10:00',
	outcome: 'nominal',
	misfires: 0,
	certAttempt: 0,
	certResult: null,
	junior: false,
	firstFlight: false,
	flyerKey: 'a',
	rejected: false,
	...p
});

describe('computeStats', () => {
	it('summarises a launch', () => {
		const s = computeStats([
			row({ kit: 'Estes Alpha III' }),
			row({ kit: 'estes alpha iii', flyerKey: 'b', junior: true, misfires: 1 }),
			row({
				motorClass: 'H',
				totalImpulse: 176,
				massG: 1100,
				certAttempt: 1,
				certResult: 'pass',
				padLabel: 'B1',
				outcome: 'recovery-issue',
				launchedAt: '2026-06-06T16:30:00'
			}),
			row({ status: 'rejected', rejected: true, outcome: null, launchedAt: null }),
			row({ status: 'racked', outcome: null, launchedAt: null })
		]);
		expect(s.cards).toBe(5);
		expect(s.flights).toBe(3);
		expect(s.flyers).toBe(2);
		expect(s.juniorFlights).toBe(1);
		expect(s.rejections).toBe(1);
		expect(s.misfires).toBe(1);
		expect(s.impulse).toBe(196);
		expect(s.highPowerFlights).toBe(1);
		expect(s.byClass).toEqual([
			{ motorClass: 'C', flights: 2 },
			{ motorClass: 'H', flights: 1 }
		]);
		expect(s.byOutcome.nominal).toBe(2);
		expect(s.byOutcome['recovery-issue']).toBe(1);
		expect(s.busiestPad).toEqual({ label: 'A1', flights: 2 });
		expect(s.topKits).toEqual([{ kit: 'Estes Alpha III', flights: 2 }]);
		expect(s.certs).toEqual([{ level: 1, attempts: 1, passes: 1 }]);
		expect(s.biggest).toEqual({ motorClass: 'H', impulse: 176 });
		expect(s.byHour.map((h) => h.flights).reduce((a, b) => a + b, 0)).toBe(3);
	});

	it('handles an empty launch', () => {
		const s = computeStats([]);
		expect(s.flights).toBe(0);
		expect(s.busiestPad).toBeNull();
		expect(s.biggest).toBeNull();
	});
});

describe('impulseSummary', () => {
	it('relates totals to familiar motors', () => {
		expect(impulseSummary(0)).toBe('0 N·s');
		expect(impulseSummary(42)).toBe('42 N·s');
		expect(impulseSummary(700)).toBe('700 N·s, about 2 full H motors');
		expect(impulseSummary(20480)).toBe('20,480 N·s, about 2 full M motors');
	});
});
