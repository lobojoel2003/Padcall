import { describe, expect, it } from 'vitest';
import { emptyCard } from '../card';
import { assessCard, minimumDistanceFt, requiredCertLevel } from '../safety';
import { installedImpulse } from '../motors';
import type { CardInput } from '../types';

function card(patch: Partial<CardInput>): CardInput {
	return { ...emptyCard(), flyerName: 'Ada', rocketName: 'Test', massG: 100, ...patch };
}

describe('requiredCertLevel', () => {
	it('model rockets need no certification, even two Gs', () => {
		expect(requiredCertLevel(installedImpulse([{ designation: 'C6-5', count: 1 }]), 50)).toBe(0);
		expect(requiredCertLevel(installedImpulse([{ designation: 'G80T', count: 2 }]), 1200)).toBe(0);
	});

	it('maps impulse to levels', () => {
		expect(requiredCertLevel(installedImpulse([{ designation: 'H128W', count: 1 }]), 1000)).toBe(1);
		expect(requiredCertLevel(installedImpulse([{ designation: 'I284W', count: 1 }]), 1000)).toBe(1);
		expect(requiredCertLevel(installedImpulse([{ designation: 'J350W', count: 1 }]), 3000)).toBe(2);
		expect(requiredCertLevel(installedImpulse([{ designation: 'L1150R', count: 1 }]), 9000)).toBe(2);
		expect(requiredCertLevel(installedImpulse([{ designation: 'M1297W', count: 1 }]), 20000)).toBe(3);
	});

	it('requires Level 1 above 1500 g even on a G', () => {
		expect(requiredCertLevel(installedImpulse([{ designation: 'G80T', count: 1 }]), 1600)).toBe(1);
	});

	it('uses total impulse for clusters', () => {
		// Three I motors: up to 1,920 N·s, a K-equivalent stack.
		expect(requiredCertLevel(installedImpulse([{ designation: 'I200W', count: 3 }]), 5000)).toBe(2);
	});
});

describe('minimumDistanceFt', () => {
	const d = (designation: string, count = 1, complex = false, mass = 500) => {
		const imp = installedImpulse([{ designation, count }]);
		const hp = imp.largestMotorClass > 'G' || imp.total > 320 || mass > 1500;
		return minimumDistanceFt(imp, hp, complex);
	};
	it('follows the model rocket table', () => {
		expect(d('C6-5')).toBe(15);
		expect(d('D12-5')).toBe(30);
		expect(d('G80T')).toBe(30);
	});
	it('follows the high power table', () => {
		expect(d('H128W')).toBe(100);
		expect(d('J350W')).toBe(100);
		expect(d('K550W')).toBe(200);
		expect(d('K550W', 1, true)).toBe(300);
		expect(d('M1297W')).toBe(500);
		expect(d('O5000')).toBe(1500);
	});
});

describe('assessCard', () => {
	it('passes a simple model rocket', () => {
		const r = assessCard(card({ motors: [{ designation: 'C6-5', count: 1 }], massG: 60 }));
		expect(r.flyable).toBe(true);
		expect(r.highPower).toBe(false);
		expect(r.minDistanceFt).toBe(15);
		expect(r.checks.find((c) => c.id === 'cert')?.title).toBe('Model rocket');
	});

	it('fails when the cert level is too low', () => {
		const r = assessCard(card({ motors: [{ designation: 'J350W', count: 1 }], certLevel: 1, massG: 3000 }));
		expect(r.flyable).toBe(false);
		expect(r.checks.find((c) => c.id === 'cert')?.title).toBe('Needs Level 2');
	});

	it('lets the RSO override the stated level', () => {
		const r = assessCard(card({ motors: [{ designation: 'J350W', count: 1 }], certLevel: 1, massG: 3000 }), 2);
		expect(r.flyable).toBe(true);
	});

	it('allows a single-motor certification attempt at the next level', () => {
		const r = assessCard(
			card({ motors: [{ designation: 'H128W', count: 1 }], certLevel: 0, certAttempt: 1, massG: 1200 })
		);
		expect(r.flyable).toBe(true);
		expect(r.checks.find((c) => c.id === 'cert')?.level).toBe('warn');
	});

	it('refuses a clustered certification attempt', () => {
		const r = assessCard(
			card({ motors: [{ designation: 'I200W', count: 2 }], certLevel: 1, certAttempt: 2, massG: 3000 })
		);
		expect(r.flyable).toBe(false);
	});

	it('blocks juniors above Level 1', () => {
		const r = assessCard(
			card({ motors: [{ designation: 'J350W', count: 1 }], certLevel: 2, junior: true, massG: 3000 })
		);
		expect(r.checks.find((c) => c.id === 'junior')?.level).toBe('fail');
	});

	it('flags low thrust-to-weight', () => {
		const r = assessCard(card({ motors: [{ designation: 'C6-5', count: 1 }], massG: 250 }));
		expect(r.thrustToWeight).toBeCloseTo(2.45, 1);
		expect(r.flyable).toBe(false);
	});

	it('marks clusters and staging as complex', () => {
		const r = assessCard(
			card({
				motors: [
					{ designation: 'C6-0', count: 1 },
					{ designation: 'B6-4', count: 1 }
				],
				stages: 2,
				massG: 50
			})
		);
		expect(r.complex).toBe(true);
	});

	it('rejects unreadable motors', () => {
		const r = assessCard(card({ motors: [{ designation: 'BIG', count: 1 }] }));
		expect(r.flyable).toBe(false);
	});
});
