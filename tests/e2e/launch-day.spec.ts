import { expect, test, type Page } from '@playwright/test';
import QRCode from 'qrcode';
import { encodeCard, cardUrl } from '../../src/lib/cardcode';
import { sanitizeCard } from '../../src/lib/card';

const MAKER = 'http://localhost:4175';
const FIELD = 'http://localhost:4174';

test.describe.configure({ mode: 'serial' });

let cardId = '';

async function drawSignature(page: Page) {
	const pad = page.getByTestId('signature');
	await pad.scrollIntoViewIfNeeded();
	const box = (await pad.boundingBox())!;
	await page.mouse.move(box.x + 30, box.y + 100);
	await page.mouse.down();
	await page.mouse.move(box.x + 120, box.y + 40, { steps: 6 });
	await page.mouse.move(box.x + 220, box.y + 110, { steps: 6 });
	await page.mouse.up();
}

async function passInspection(page: Page) {
	for (const item of await page.locator('.tick').all()) await item.click();
	await page.getByLabel('RSO name or initials').fill('Grace H.');
	await drawSignature(page);
	await page.getByTestId('pass').click();
	await expect(page).toHaveURL(/\/rso\?done=/);
}

test('the health check reports the build', async ({ request }) => {
	const res = await request.get('/api/health');
	expect(res.ok()).toBe(true);
	const body = await res.json();
	expect(body).toMatchObject({ ok: true, name: 'padcall', database: 'ok', launch: null });
	expect(body.version).toMatch(/^\d+\.\d+\.\d+$/);
});

test('an officer opens the launch', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'No launch is open' })).toBeVisible();
	await page.getByLabel('Launch name').fill('June Launch');
	await page.getByTestId('open-launch').click();
	await expect(page.getByRole('heading', { name: 'June Launch' })).toBeVisible();
	await expect(page.getByTestId('range-status')).toHaveText(/Range open/);
});

test('a flyer fills in a card at the prep table', async ({ page }) => {
	await page.goto('/cards/new');
	await page.getByLabel('Name', { exact: true }).fill('Ada Lovelace');
	await page.getByLabel('Member number').fill('98765');
	await page.locator('.segmented label', { hasText: 'L1' }).click();
	await page.getByLabel('Rocket name').fill('Big Red');
	await page.getByLabel(/Kit or manufacturer/).fill('Madcow DX3');
	await page.getByLabel(/Liftoff mass/).fill('40');
	await page.locator('.segmented label', { hasText: '1010 rail' }).click();
	await page.getByLabel(/^Motor/).fill('h128w-14a');

	await expect(page.getByTestId('required-cert')).toHaveText('Level 1');
	await expect(page.getByTestId('impulse')).toHaveText('≤ 320 N·s');

	await page.getByTestId('submit-card').click();
	await expect(page).toHaveURL(/\/cards\/[0-9A-Z]{6}\?created=1/);
	await expect(page.getByTestId('created')).toBeVisible();
	cardId = page.url().match(/cards\/([0-9A-Z]{6})/)![1];
	await expect(page.getByTestId('card-code')).toHaveText(`${cardId.slice(0, 3)}-${cardId.slice(3)}`);
});

test('the card prints as a PDF', async ({ request }) => {
	const res = await request.get(`/cards/${cardId}/card.pdf`);
	expect(res.status()).toBe(200);
	expect(res.headers()['content-type']).toBe('application/pdf');
	expect((await res.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('the RSO must finish the checklist before passing a rocket', async ({ page }) => {
	await page.goto('/rso');
	await page.getByTestId('code-input').fill(cardId.toLowerCase());
	await page.getByRole('button', { name: 'Open' }).click();
	await expect(page).toHaveURL(new RegExp(`/rso/${cardId}$`));
	await expect(page.getByTestId('pass')).toBeDisabled();
	await passInspection(page);
	await expect(page.getByRole('status')).toContainText('passed');
});

test('the LCO racks the flight on the suggested pad and logs it, live on the display', async ({ page, context }) => {
	const display = await context.newPage();
	await display.goto('/display');

	await page.goto('/lco');
	const best = page.locator('[data-queue] [data-testid^="suggest-"]').first();
	await expect(best).toHaveText('★ B2');
	await best.click();
	await expect(page.getByTestId('pad-B2')).toContainText('Big Red');

	// The display follows along over Server-Sent Events, without a reload.
	await expect(display.getByTestId('pad-B2')).toContainText('Big Red');

	await page.getByTestId('pad-B2').click();
	await expect(page.getByTestId('call-text')).toHaveText(
		'On pad B2, Ada Lovelace with “Big Red” (Madcow DX3), on an H128W-14A.'
	);
	await page.getByTestId('call').click();
	await expect(page.getByTestId('pad-B2')).toContainText('Called');
	await page.getByTestId('outcome-nominal').click();
	await expect(page.getByTestId('pad-B2')).toContainText('Empty');
	await expect(display.getByTestId('pad-B2')).toContainText('Empty');

	await page.goto('/stats');
	await expect(page.getByTestId('stat-flights')).toHaveText('1');
});

test('a card made at home is checked in from a photo of its QR code', async ({ page }) => {
	await page.goto(`${MAKER}/?club=High%20Desert%20Rocketry&field=${encodeURIComponent(FIELD)}`);
	await expect(page.getByText('High Desert Rocketry')).toBeVisible();
	await page.getByLabel('Name', { exact: true }).fill('Grace Hopper');
	await page.getByLabel('Rocket name').fill('Bug Hunter');
	await page.getByLabel(/Liftoff mass/).fill('2');
	await page.getByLabel(/^Motor/).fill('C6-5');

	const download = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Download printable card' }).click();
	const file = await download;
	expect(file.suggestedFilename()).toMatch(/^flight-card-[0-9A-Z]{6}\.pdf$/);

	// Rebuild the QR the PDF carries and hand it to the RSO's photo scanner.
	const { id, draft } = await page.evaluate(() => ({
		id: localStorage.getItem('padcall:maker:id')!,
		draft: localStorage.getItem('padcall:maker:draft')!
	}));
	const card = sanitizeCard(JSON.parse(draft));
	const png = await QRCode.toBuffer(cardUrl(FIELD, encodeCard(id, card)), { margin: 4, scale: 6 });

	await page.goto(`${FIELD}/rso`);
	await page.locator('input[type=file]').setInputFiles({ name: 'card.png', mimeType: 'image/png', buffer: png });
	await expect(page).toHaveURL(new RegExp(`/rso/${id}$`));
	await expect(page.getByRole('heading', { name: 'Bug Hunter' })).toBeVisible();
	await expect(page.getByText('Printed at home')).toBeVisible();
});

test('a pre-printed paper card opens the transcription form', async ({ page }) => {
	await page.goto('/rso');
	await page.getByTestId('code-input').fill('PAP-ER1');
	await page.getByRole('button', { name: 'Open' }).click();
	await expect(page).toHaveURL(/\/cards\/new\?id=PAPER1/);
	await expect(page.getByRole('heading', { name: 'Transcribe paper card PAP-ER1' })).toBeVisible();
});

test('a range hold shows everywhere', async ({ page, context }) => {
	const display = await context.newPage();
	await display.goto('/display');
	await page.goto('/lco');
	await page.getByTestId('range-hold').click();
	await expect(display.getByTestId('display-range')).toHaveText(/RANGE ON HOLD/);
	await expect(page.getByTestId('range-status')).toHaveText(/on hold/);
	await page.getByTestId('range-open').click();
	await expect(display.getByTestId('display-range')).toHaveText(/RANGE OPEN/);
});

test('the officer PIN protects officer pages', async ({ page, browser }) => {
	await page.goto('/settings#pin');
	await page.getByLabel('New PIN').fill('2468');
	await page.getByLabel('Repeat PIN').fill('2468');
	await page.getByRole('button', { name: 'Set PIN' }).click();
	await expect(page.getByRole('button', { name: 'Change PIN' })).toBeVisible();
	// The device that set the PIN stays signed in.
	await page.goto('/lco');
	await expect(page).toHaveURL(/\/lco$/);

	const stranger = await browser.newPage();
	await stranger.goto(`${FIELD}/lco`);
	await expect(stranger).toHaveURL(/\/login\?next=%2Flco/);
	await stranger.getByLabel('PIN').fill('1111');
	await stranger.getByRole('button', { name: 'Sign in' }).click();
	await expect(stranger.getByRole('alert')).toHaveText('That PIN is not right.');
	await stranger.getByLabel('PIN').fill('2468');
	await stranger.getByRole('button', { name: 'Sign in' }).click();
	await expect(stranger).toHaveURL(/\/lco$/);

	// Flyers can still fill in cards without the PIN.
	const flyer = await browser.newPage();
	await flyer.goto(`${FIELD}/cards/new`);
	await expect(flyer.getByRole('heading', { name: 'Fill in a flight card' })).toBeVisible();
	const blocked = await flyer.request.get(`${FIELD}/api/officer/anything`);
	expect(blocked.status()).toBe(401);
});
