import type { Units } from './types';

export const MM_PER_IN = 25.4;
export const G_PER_OZ = 28.349523125;
export const M_PER_FT = 0.3048;

export interface UnitLabels {
	length: string;
	diameter: string;
	mass: string;
	distance: string;
}

export function unitLabels(units: Units): UnitLabels {
	return units === 'metric'
		? { length: 'cm', diameter: 'mm', mass: 'g', distance: 'm' }
		: { length: 'in', diameter: 'in', mass: 'oz', distance: 'ft' };
}

function round(n: number, digits: number): number {
	const f = 10 ** digits;
	return Math.round(n * f) / f;
}

/** Convert a stored millimetre length to the display unit for the length field. */
export function lengthToDisplay(mm: number | null, units: Units): number | null {
	if (mm == null) return null;
	return units === 'metric' ? round(mm / 10, 1) : round(mm / MM_PER_IN, 1);
}

export function lengthFromDisplay(v: number | null, units: Units): number | null {
	if (v == null || !Number.isFinite(v) || v <= 0) return null;
	return units === 'metric' ? v * 10 : v * MM_PER_IN;
}

export function diameterToDisplay(mm: number | null, units: Units): number | null {
	if (mm == null) return null;
	return units === 'metric' ? round(mm, 1) : round(mm / MM_PER_IN, 2);
}

export function diameterFromDisplay(v: number | null, units: Units): number | null {
	if (v == null || !Number.isFinite(v) || v <= 0) return null;
	return units === 'metric' ? v : v * MM_PER_IN;
}

export function massToDisplay(g: number | null, units: Units): number | null {
	if (g == null) return null;
	return units === 'metric' ? Math.round(g) : round(g / G_PER_OZ, 1);
}

export function massFromDisplay(v: number | null, units: Units): number | null {
	if (v == null || !Number.isFinite(v) || v <= 0) return null;
	return units === 'metric' ? v : v * G_PER_OZ;
}

export function formatMass(g: number | null, units: Units): string {
	if (g == null) return '—';
	if (units === 'metric') return g >= 1000 ? `${round(g / 1000, 2)} kg` : `${Math.round(g)} g`;
	const oz = g / G_PER_OZ;
	return oz >= 16 ? `${round(oz / 16, 2)} lb` : `${round(oz, 1)} oz`;
}

export function formatLength(mm: number | null, units: Units): string {
	if (mm == null) return '—';
	return units === 'metric' ? `${round(mm / 10, 1)} cm` : `${round(mm / MM_PER_IN, 1)} in`;
}

export function formatDiameter(mm: number | null, units: Units): string {
	if (mm == null) return '—';
	return units === 'metric' ? `${round(mm, 1)} mm` : `${round(mm / MM_PER_IN, 2)} in`;
}

export function formatDistance(ft: number, units: Units): string {
	return units === 'metric' ? `${Math.round(ft * M_PER_FT)} m` : `${ft} ft`;
}
