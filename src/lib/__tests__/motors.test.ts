import { describe, expect, it } from 'vitest';
import { classForImpulse, installedImpulse, parseMotor, speakMotor, articleFor } from '../motors';

describe('parseMotor', () => {
	it.each([
		['C6-5', 'C', 6, null, '5'],
		['1/2A6-2', '1/2A', 6, null, '2'],
		['A10-3T', 'A', 10, null, '3T'],
		['H128W-14A', 'H', 128, 'W', '14A'],
		['J350W', 'J', 350, 'W', null],
		['K1100T-P', 'K', 1100, 'T', 'P'],
		['h128w-m', 'H', 128, 'W', 'M'],
		['I204IM', 'I', 204, 'IM', null],
		[' G80T-7 ', 'G', 80, 'T', '7']
	])('parses %s', (raw, cls, thrust, prop, delay) => {
		const m = parseMotor(raw)!;
		expect(m.motorClass).toBe(cls);
		expect(m.averageThrust).toBe(thrust);
		expect(m.propellant).toBe(prop);
		expect(m.delay).toBe(delay);
	});

	it.each(['', 'rocket', 'Z12-3', '38mm', 'P1000', 'BIG', 'H'])('rejects %j', (raw) => {
		expect(parseMotor(raw)).toBeNull();
	});
});

describe('classForImpulse', () => {
	it('uses inclusive upper bounds', () => {
		expect(classForImpulse(10)).toBe('C');
		expect(classForImpulse(10.01)).toBe('D');
		expect(classForImpulse(160)).toBe('G');
		expect(classForImpulse(176)).toBe('H');
		expect(classForImpulse(0.5)).toBe('1/4A');
		expect(classForImpulse(99999)).toBe('O');
	});
});

describe('installedImpulse', () => {
	it('uses the class upper bound when the impulse is unknown', () => {
		const imp = installedImpulse([{ designation: 'H128W-14A', count: 1 }]);
		expect(imp.total).toBe(320);
		expect(imp.exact).toBe(false);
		expect(imp.motorClass).toBe('H');
	});

	it('uses exact impulse when stated and plausible', () => {
		const imp = installedImpulse([{ designation: 'H128W-14A', count: 1, impulse: 176 }]);
		expect(imp.total).toBe(176);
		expect(imp.exact).toBe(true);
	});

	it('ignores an exact impulse outside the motor class', () => {
		const imp = installedImpulse([{ designation: 'H128W', count: 1, impulse: 1000 }]);
		expect(imp.total).toBe(320);
	});

	it('adds clusters and reports the largest motor', () => {
		const imp = installedImpulse([
			{ designation: 'G80T-7', count: 2 },
			{ designation: 'C6-5', count: 1 }
		]);
		expect(imp.total).toBe(330);
		expect(imp.motorClass).toBe('I');
		expect(imp.largestMotorClass).toBe('G');
		expect(imp.motorCount).toBe(3);
		expect(imp.averageThrust).toBe(166);
	});

	it('collects unreadable designations', () => {
		expect(installedImpulse([{ designation: 'big one', count: 1 }]).invalid).toEqual(['big one']);
	});
});

describe('speech', () => {
	it('reads propellants for larger motors only', () => {
		expect(speakMotor('H128W-14A')).toBe('H 128 White Lightning');
		expect(speakMotor('1/2A6-2')).toBe('half A 6');
		expect(speakMotor('C6-5')).toBe('C 6');
		expect(speakMotor('J350XX')).toBe('J 350');
	});

	it('chooses the article by letter sound', () => {
		expect(articleFor('H')).toBe('an');
		expect(articleFor('F')).toBe('an');
		expect(articleFor('C')).toBe('a');
		expect(articleFor('K')).toBe('a');
		expect(articleFor('1/2A')).toBe('a');
	});
});
