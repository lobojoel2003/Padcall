import { describe, expect, it } from 'vitest';
import { noPadExplanation, suggestPads, type FlightNeeds, type PadRules } from '../pads';
import type { Pad, Rack } from '../types';

const racks: Rack[] = [
	{ id: 1, name: 'A', distanceFt: 30, awayCell: false, sort: 0 },
	{ id: 2, name: 'B', distanceFt: 100, awayCell: false, sort: 1 },
	{ id: 3, name: 'C', distanceFt: 200, awayCell: false, sort: 2 },
	{ id: 4, name: 'Away', distanceFt: 500, awayCell: true, sort: 3 }
];

const pads: Pad[] = [
	{ id: 1, rackId: 1, label: 'A1', launcher: 'rod-1/8', maxClass: 'G', enabled: true, sort: 0 },
	{ id: 2, rackId: 1, label: 'A2', launcher: 'rod-3/16', maxClass: 'G', enabled: true, sort: 1 },
	{ id: 3, rackId: 2, label: 'B1', launcher: 'rail-1010', maxClass: 'J', enabled: true, sort: 0 },
	{ id: 4, rackId: 3, label: 'C1', launcher: 'rail-1010', maxClass: 'K', enabled: true, sort: 0 },
	{ id: 5, rackId: 3, label: 'C2', launcher: 'rail-1515', maxClass: 'K', enabled: true, sort: 1 },
	{ id: 6, rackId: 4, label: 'D1', launcher: 'rail-1515', maxClass: 'M', enabled: true, sort: 0 },
	{ id: 7, rackId: 4, label: 'D2', launcher: 'open', maxClass: 'O', enabled: true, sort: 1 },
	{ id: 8, rackId: 1, label: 'A3', launcher: 'rod-1/8', maxClass: 'G', enabled: false, sort: 2 }
];

const rules: PadRules = { awayCellMinClass: 'L', complexToAwayCell: false };

const needs = (p: Partial<FlightNeeds>): FlightNeeds => ({
	launcher: 'rod-1/8',
	motorClass: 'C',
	minDistanceFt: 15,
	complex: false,
	...p
});

describe('suggestPads', () => {
	it('keeps small rockets on the close rack', () => {
		const { suggestions } = suggestPads(needs({}), pads, racks, new Set(), rules);
		expect(suggestions.map((s) => s.pad.label)).toEqual(['A1']);
	});

	it('skips occupied and disabled pads', () => {
		const { suggestions, rejections } = suggestPads(needs({}), pads, racks, new Set([1]), rules);
		expect(suggestions).toHaveLength(0);
		expect(rejections.find((r) => r.pad.label === 'A1')?.reason).toBe('Pad is occupied');
		expect(rejections.find((r) => r.pad.label === 'A3')?.reason).toBe('Pad is out of service');
	});

	it('prefers the tightest rack that is far enough', () => {
		const { suggestions } = suggestPads(
			needs({ launcher: 'rail-1010', motorClass: 'H', minDistanceFt: 100 }),
			pads,
			racks,
			new Set(),
			rules
		);
		expect(suggestions[0].pad.label).toBe('B1');
		expect(suggestions[1].pad.label).toBe('C1');
	});

	it('moves a flight out when the close rack is full', () => {
		const { suggestions } = suggestPads(
			needs({ launcher: 'rail-1010', motorClass: 'H', minDistanceFt: 100 }),
			pads,
			racks,
			new Set([3]),
			rules
		);
		expect(suggestions[0].pad.label).toBe('C1');
	});

	it('sends flights at the away-cell class to the away cell', () => {
		const { suggestions } = suggestPads(
			needs({ launcher: 'rail-1515', motorClass: 'L', minDistanceFt: 300 }),
			pads,
			racks,
			new Set(),
			rules
		);
		expect(suggestions.map((s) => s.pad.label)).toEqual(['D1']);
	});

	it('can send complex flights to the away cell', () => {
		const { suggestions } = suggestPads(
			needs({ launcher: 'rail-1515', motorClass: 'H', minDistanceFt: 200, complex: true }),
			pads,
			racks,
			new Set(),
			{ ...rules, complexToAwayCell: true }
		);
		expect(suggestions.map((s) => s.pad.label)).toEqual(['D1']);
	});

	it('only gives open spots to flyers with their own launcher', () => {
		const { suggestions } = suggestPads(
			needs({ launcher: 'own', motorClass: 'M', minDistanceFt: 500 }),
			pads,
			racks,
			new Set(),
			rules
		);
		expect(suggestions.map((s) => s.pad.label)).toEqual(['D2']);
	});

	it('explains when nothing fits', () => {
		const { suggestions, rejections } = suggestPads(
			needs({ launcher: 'rail-1515', motorClass: 'N', minDistanceFt: 1000 }),
			pads,
			racks,
			new Set(),
			rules
		);
		expect(suggestions).toHaveLength(0);
		expect(noPadExplanation(rejections)).toMatch(/^No free pad fits\./);
	});
});
