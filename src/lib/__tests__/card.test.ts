import { describe, expect, it } from 'vitest';
import { emptyCard, sanitizeCard, validateCard } from '../card';

describe('sanitizeCard', () => {
	it('coerces and trims untrusted input', () => {
		const c = sanitizeCard({
			flyerName: '  Ada   Lovelace ',
			certLevel: '2',
			junior: 'on',
			massG: '1200',
			lengthMm: -5,
			recovery: 'rubber-band',
			launcher: 'rail-1010',
			motors: [{ designation: ' h128w-14a ', count: '12' }, { designation: '' }],
			stages: 9
		});
		expect(c.flyerName).toBe('Ada Lovelace');
		expect(c.certLevel).toBe(2);
		expect(c.junior).toBe(true);
		expect(c.massG).toBe(1200);
		expect(c.lengthMm).toBeNull();
		expect(c.recovery).toBe('parachute');
		expect(c.launcher).toBe('rail-1010');
		expect(c.motors).toEqual([{ designation: 'H128W-14A', count: 9, impulse: null }]);
		expect(c.stages).toBe(3);
	});

	it('survives garbage', () => {
		expect(sanitizeCard(null).motors).toEqual([]);
		expect(sanitizeCard('x').flyerName).toBe('');
	});
});

describe('validateCard', () => {
	it('requires the basics', () => {
		const errors = validateCard({ ...emptyCard(), motors: [] });
		expect(Object.keys(errors).sort()).toEqual(['flyerName', 'motors', 'rocketName']);
	});

	it('checks certification attempts follow the current level', () => {
		const errors = validateCard({
			...emptyCard(),
			flyerName: 'A',
			rocketName: 'B',
			motors: [{ designation: 'J350W', count: 1 }],
			certLevel: 0,
			certAttempt: 2,
			flyerOrg: 'none'
		});
		expect(errors.certAttempt).toMatch(/only attempt Level 1/);
	});
});
