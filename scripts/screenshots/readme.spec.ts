/**
 * Seeds a fictional launch and captures the screenshots used in README.md.
 * Every name here is made up.
 */
import { DatabaseSync } from 'node:sqlite';
import { expect, test, type Page } from '@playwright/test';
import { cardUrl, encodeCard } from '../../src/lib/cardcode';
import { emptyCard } from '../../src/lib/card';
import type { CardInput } from '../../src/lib/types';

const OUT = 'docs/images';
const DB = 'test-results/demo.db';

function card(p: Partial<CardInput>): CardInput {
	return { ...emptyCard(), flyerOrg: 'NAR', ...p };
}

const FLIGHTS: [string, CardInput][] = [
	[
		'MC1A01',
		card({
			flyerName: 'Maya Chen',
			memberNo: '104233',
			certLevel: 2,
			rocketName: 'Copper Kettle',
			kit: '4-inch dual deploy kit',
			massG: 4900,
			lengthMm: 2032,
			diameterMm: 102,
			recovery: 'dual-deploy',
			launcher: 'rail-1515',
			motors: [{ designation: 'K550W-L', count: 1 }],
			firstFlight: true
		})
	],
	[
		'SA2B02',
		card({
			flyerName: 'Sam Ortiz',
			memberNo: '99812',
			certLevel: 1,
			rocketName: 'Dust Devil',
			kit: '38mm minimum diameter',
			massG: 1100,
			recovery: 'parachute',
			launcher: 'rail-1010',
			motors: [{ designation: 'H128W-14A', count: 1, impulse: 176 }]
		})
	],
	[
		'PN3C03',
		card({
			flyerName: 'Priya Nair',
			flyerOrg: 'none',
			rocketName: 'Little Wren',
			kit: 'Classic 3FNC kit',
			massG: 45,
			recovery: 'streamer',
			launcher: 'rod-1/8',
			motors: [{ designation: 'B6-4', count: 1 }]
		})
	],
	[
		'YB4D04',
		card({
			flyerName: 'Leo Brandt',
			memberNo: '87120',
			certLevel: 0,
			junior: true,
			rocketName: 'Starling',
			kit: 'Scratch built',
			massG: 140,
			recovery: 'parachute',
			launcher: 'rod-3/16',
			motors: [{ designation: 'E12-6', count: 1 }]
		})
	],
	[
		'JA5E05',
		card({
			flyerName: 'Jo Okafor',
			flyerOrg: 'TRA',
			memberNo: '20455',
			certLevel: 1,
			certAttempt: 2,
			rocketName: 'Long Shadow',
			kit: '3-inch kit',
			massG: 2600,
			recovery: 'dual-deploy',
			launcher: 'rail-1010',
			motors: [{ designation: 'J350W-M', count: 1 }],
			headsUp: true
		})
	],
	[
		'RA6F06',
		card({
			flyerName: 'Rita Alvarez',
			memberNo: '77301',
			certLevel: 1,
			rocketName: 'Tumbleweed',
			kit: 'Scratch built',
			massG: 950,
			recovery: 'parachute',
			launcher: 'rail-1010',
			motors: [{ designation: 'G80T-7', count: 1 }]
		})
	],
	[
		'TB7G07',
		card({
			flyerName: 'Tom Becker',
			flyerOrg: 'none',
			rocketName: 'Triple Play',
			kit: 'Cluster kit',
			massG: 230,
			recovery: 'parachute',
			launcher: 'rod-3/16',
			motors: [{ designation: 'C6-5', count: 3 }]
		})
	],
	[
		'AK8H08',
		card({
			flyerName: 'Ava Kim',
			flyerOrg: 'none',
			rocketName: 'Pocket Comet',
			kit: 'Classic 3FNC kit',
			massG: 38,
			recovery: 'streamer',
			launcher: 'rod-1/8',
			motors: [{ designation: 'A8-3', count: 1 }]
		})
	],
	[
		'NP9J09',
		card({
			flyerName: 'Noah Patel',
			memberNo: '65012',
			certLevel: 1,
			certAttempt: 0,
			rocketName: 'Basalt',
			kit: '54mm kit',
			massG: 1600,
			recovery: 'parachute',
			launcher: 'rail-1010',
			motors: [{ designation: 'I284W-M', count: 1 }]
		})
	],
	[
		'KX0K10',
		card({
			flyerName: 'Kai Larsen',
			flyerOrg: 'none',
			rocketName: 'Two Step',
			kit: 'Two-stage kit',
			massG: 70,
			recovery: 'streamer',
			launcher: 'rod-1/8',
			stages: 2,
			motors: [
				{ designation: 'C6-0', count: 1 },
				{ designation: 'B6-6', count: 1 }
			]
		})
	],
	[
		'DM1M11',
		card({
			flyerName: 'Dee Morgan',
			memberNo: '30098',
			certLevel: 3,
			rocketName: 'Juniper',
			kit: '6-inch kit',
			massG: 15800,
			recovery: 'dual-deploy',
			launcher: 'rail-1515',
			motors: [{ designation: 'M1297W-P', count: 1 }]
		})
	],
	[
		'BH2N12',
		card({
			flyerName: 'Ben Hart',
			flyerOrg: 'none',
			rocketName: 'Paper Hawk',
			kit: 'Glider kit',
			massG: 30,
			recovery: 'glide',
			launcher: 'rod-1/8',
			motors: [{ designation: '1/2A6-2', count: 1 }],
			firstFlight: true
		})
	],
	[
		'EV3P13',
		card({
			flyerName: 'Eli Vance',
			memberNo: '41150',
			certLevel: 1,
			rocketName: 'Firebrick',
			kit: '3-inch kit',
			massG: 1800,
			recovery: 'parachute',
			launcher: 'rail-1010',
			motors: [{ designation: 'H180W-M', count: 1 }]
		})
	]
];

async function shot(page: Page, name: string, fullPage = false) {
	await page.waitForTimeout(250);
	await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
}

async function inspect(page: Page, id: string) {
	await page.goto(`/rso/${id}`);
	for (const item of await page.locator('.tick').all()) await item.click();
	await page.getByLabel('RSO name or initials').fill('R. Quinn');
	const pad = page.getByTestId('signature');
	await pad.scrollIntoViewIfNeeded();
	const b = (await pad.boundingBox())!;
	await page.mouse.move(b.x + 40, b.y + 95);
	await page.mouse.down();
	for (const [dx, dy] of [
		[70, 40],
		[100, 95],
		[130, 45],
		[175, 90],
		[230, 60],
		[280, 80]
	])
		await page.mouse.move(b.x + dx, b.y + dy, { steps: 5 });
	await page.mouse.up();
	await page.getByTestId('pass').click();
	await expect(page).toHaveURL(/\/rso\?done=/);
}

async function lco(page: Page, form: string, data: Record<string, string>) {
	await page.evaluate(
		async ([action, fields]) => {
			const body = new FormData();
			for (const [k, v] of Object.entries(fields)) body.set(k, v);
			const res = await fetch(`/lco?/${action}`, { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } });
			if (!res.ok) throw new Error(await res.text());
		},
		[form, data] as const
	);
}

test('README screenshots', async ({ page, browser }) => {
	// Club settings and the launch.
	await page.goto('/settings');
	await page.getByLabel('Club name').fill('Sagebrush Rocketry Club');
	await page.getByLabel('Launch site').fill('Dry Lake Field');
	await page.getByRole('button', { name: 'Save club settings' }).click();
	await page.goto('/');
	await page.getByLabel('Launch name').fill('June Launch');
	await page.getByLabel('Waiver ceiling (ft)').fill('8000');
	await page.getByTestId('open-launch').click();
	await expect(page.getByRole('heading', { name: 'June Launch' })).toBeVisible();

	// Cards arrive: some filled at home, some at the prep table.
	for (const [id, c] of FLIGHTS) {
		const res = await page.request.post('/api/cards/import', {
			data: { text: cardUrl('http://padcall.local', encodeCard(id, c)) }
		});
		expect(res.ok()).toBe(true);
	}

	// RSO passes most of them.
	for (const [id] of FLIGHTS.slice(0, 11)) await inspect(page, id);

	// The LCO flies the morning.
	const pads: Record<string, string> = {};
	await page.goto('/lco');
	const flown: [string, string, string][] = [
		['PN3C03', 'A1', 'nominal'],
		['AK8H08', 'A2', 'nominal'],
		['SA2B02', 'B2', 'nominal'],
		['YB4D04', 'A3', 'recovery-issue'],
		['RA6F06', 'B3', 'nominal'],
		['NP9J09', 'B2', 'nominal']
	];
	const db = new DatabaseSync(DB);
	const padRows = db.prepare('SELECT id, label FROM pads').all() as { id: number; label: string }[];
	for (const r of padRows) pads[r.label] = String(r.id);
	for (const [id, pad, outcome] of flown) {
		await lco(page, 'rack', { cardId: id, padId: pads[pad] });
		await lco(page, 'called', { cardId: id });
		await lco(page, 'launched', { cardId: id, outcome });
	}
	// Spread the morning's flights across the clock for the stats page.
	const times = ['09:42', '10:05', '10:31', '11:12', '11:48', '12:20'];
	flown.forEach(([id], i) => {
		db.prepare('UPDATE cards SET launched_at = ? WHERE id = ?').run(`2026-06-06T${times[i]}:00`, id);
	});
	db.prepare(`UPDATE cards SET cert_result = 'pass' WHERE id = 'JA5E05'`).run();

	// Rockets now on the pads.
	await lco(page, 'rack', { cardId: 'MC1A01', padId: pads['C2'] });
	await lco(page, 'rack', { cardId: 'TB7G07', padId: pads['A4'] });
	await lco(page, 'rack', { cardId: 'KX0K10', padId: pads['A2'] });
	await lco(page, 'rack', { cardId: 'JA5E05', padId: pads['C1'] });
	await lco(page, 'called', { cardId: 'MC1A01' });
	db.close();

	// Home.
	await page.goto('/');
	await shot(page, 'home');

	// Prep table: a card being filled in.
	await page.goto('/cards/new');
	await page.getByLabel('Name', { exact: true }).fill('Iris Walker');
	await page.getByLabel('Member number').fill('51207');
	await page.locator('.segmented label', { hasText: 'L1' }).click();
	await page.getByLabel('Rocket name').fill('Meadowlark');
	await page.getByLabel(/Kit or manufacturer/).fill('3-inch kit');
	await page.getByLabel('Colors').fill('Yellow / black');
	await page.getByLabel(/Length/).fill('58');
	await page.getByLabel(/Diameter/).fill('3');
	await page.getByLabel(/Liftoff mass/).fill('62');
	await page.locator('.segmented label', { hasText: '1010 rail' }).click();
	await page.getByLabel(/^Motor/).fill('I284W-M');
	await page.getByLabel('Recovery').selectOption('dual-deploy');
	await shot(page, 'card-form');

	// The RSO table, mid-inspection.
	await page.goto('/rso/EV3P13');
	const ticks = page.locator('.tick');
	for (let i = 0; i < 5; i++) await ticks.nth(i).click();
	await page.getByLabel('RSO name or initials').fill('R. Quinn');
	await shot(page, 'rso');

	// The pad board, placing a flight.
	await page.goto('/lco');
	await page
		.locator('[data-queue="DM1M11"]')
		.getByRole('button', { name: /Other pad/ })
		.click();
	await shot(page, 'pad-board');

	// The call panel.
	await page.goto('/lco');
	await page.getByTestId('pad-C2').click();
	await shot(page, 'pad-call');

	// Shade theme.
	await page.evaluate(() => localStorage.setItem('padcall:theme', 'shade'));
	await page.goto('/lco');
	await shot(page, 'pad-board-shade');
	await page.evaluate(() => localStorage.setItem('padcall:theme', 'sun'));

	// Stats.
	await page.goto('/stats');
	await shot(page, 'stats', true);

	// Range display on a wide screen.
	const tv = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.5 });
	await tv.goto('/display');
	await shot(tv, 'display');
});
