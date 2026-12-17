import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { renderCardsPdf } from '../pdf';
import { emptyCard } from '../card';
import { cardUrl, encodeCard } from '../cardcode';
import type { CardInput } from '../types';

const card: CardInput = {
	...emptyCard(),
	flyerName: 'Ada Lovelace',
	flyerOrg: 'NAR',
	memberNo: '98765',
	certLevel: 1,
	rocketName: 'Big Red “Bertha”',
	kit: 'Madcow DX3 ✈',
	color: 'Red / black',
	lengthMm: 1524,
	diameterMm: 76,
	massG: 2100,
	recovery: 'dual-deploy',
	launcher: 'rail-1010',
	motors: [{ designation: 'H128W-14A', count: 1, impulse: null }],
	firstFlight: true,
	headsUp: false,
	certAttempt: 0,
	notes: 'Altimeter beeps 3 times when armed. Please call the flight as heads up if the wind picks up past 15 mph.'
};

describe('renderCardsPdf', () => {
	it('renders filled and blank cards', async () => {
		const bytes = await renderCardsPdf(
			[
				{ id: 'K7Q4M2', card, qrText: cardUrl('http://padcall.local', encodeCard('K7Q4M2', card)) },
				{ id: 'B9X2HT', card: null, qrText: 'http://padcall.local/s#id.B9X2HT' },
				{ id: 'C1C1C1', card: null, qrText: 'http://padcall.local/s#id.C1C1C1' }
			],
			{
				clubName: 'High Desert Rocketry Society',
				launchName: 'June Launch · 2026-06-06',
				units: 'imperial',
				fieldUrl: 'http://padcall.local',
				version: 'v1.0.0'
			}
		);
		expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
		if (process.env.PADCALL_PDF_OUT) writeFileSync(process.env.PADCALL_PDF_OUT, bytes);
	});
});
