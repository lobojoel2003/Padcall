import { describe, expect, it } from 'vitest';
import {
	formatDistance,
	formatMass,
	lengthFromDisplay,
	lengthToDisplay,
	massFromDisplay,
	massToDisplay
} from '../units';

describe('units', () => {
	it('round-trips imperial values', () => {
		expect(lengthToDisplay(lengthFromDisplay(36, 'imperial'), 'imperial')).toBe(36);
		expect(massToDisplay(massFromDisplay(48, 'imperial'), 'imperial')).toBe(48);
	});
	it('round-trips metric values', () => {
		expect(lengthToDisplay(lengthFromDisplay(91.4, 'metric'), 'metric')).toBe(91.4);
		expect(massToDisplay(massFromDisplay(1350, 'metric'), 'metric')).toBe(1350);
	});
	it('formats', () => {
		expect(formatMass(1360.78, 'imperial')).toBe('3 lb');
		expect(formatMass(100, 'imperial')).toBe('3.5 oz');
		expect(formatMass(1500, 'metric')).toBe('1.5 kg');
		expect(formatDistance(100, 'metric')).toBe('30 m');
		expect(lengthFromDisplay(-1, 'metric')).toBeNull();
	});
});
