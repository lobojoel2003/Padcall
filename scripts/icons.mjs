// Render the PWA icons from static/favicon.svg. Run: node scripts/icons.mjs
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../static/favicon.svg', import.meta.url), 'utf8');
const inner = svg
	.replace(/<svg[^>]*>/, '')
	.replace('</svg>', '')
	.replace(/<rect width="64" height="64" rx="14"[^>]*\/>/, '');

const targets = [
	{ file: 'static/icons/icon-192.png', size: 192, body: svg },
	{ file: 'static/icons/icon-512.png', size: 512, body: svg },
	{ file: 'static/icons/apple-touch-icon.png', size: 180, body: svg.replace('rx="14"', 'rx="0"') },
	{
		// Maskable: full-bleed background, artwork inside the 80% safe zone.
		file: 'static/icons/icon-maskable-512.png',
		size: 512,
		body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#E8430C"/><g transform="translate(9.6 9.6) scale(0.7)">${inner}</g></svg>`
	}
];

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined });
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const t of targets) {
	await page.setViewportSize({ width: t.size, height: t.size });
	await page.setContent(
		`<html><body style="margin:0;background:transparent">${t.body.replace('<svg', `<svg width="${t.size}" height="${t.size}"`)}</body></html>`
	);
	await page.locator('svg').screenshot({ path: t.file, omitBackground: true });
	console.log('wrote', t.file);
}
await browser.close();
