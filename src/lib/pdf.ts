/**
 * Printable flight cards. Two cards per US Letter page, each a half sheet,
 * with a QR code that carries the card. Runs in the browser (for the
 * at-home card maker) and on the field server.
 *
 * Every card keeps paper boxes for the RSO and LCO, so the range can keep
 * running on paper if the field computer goes down.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import { formatCode } from './cardcode';
import { assessCard } from './safety';
import { CERT_LABELS, ORGS, launcherLabel, recoveryLabel, type CardInput, type Units } from './types';
import { formatDiameter, formatDistance, formatLength, formatMass } from './units';

export interface PrintableCard {
	id: string;
	/** Null prints a blank card for filling in by hand. */
	card: CardInput | null;
	/** Text encoded in the QR code. */
	qrText: string;
}

export interface PrintOptions {
	clubName: string;
	launchName?: string;
	units: Units;
	fieldUrl: string;
	version?: string;
}

const PAGE_W = 612;
const PAGE_H = 792;
const CARD_H = PAGE_H / 2;
const M = 24;
const INK = rgb(0, 0, 0);
const MUTED = rgb(0.32, 0.32, 0.32);
const RULE = rgb(0.6, 0.6, 0.6);

interface Fonts {
	regular: PDFFont;
	bold: PDFFont;
	mono: PDFFont;
	charset: Set<number>;
}

/** Standard PDF fonts only cover WinAnsi; swap anything else for a safe glyph. */
function safe(fonts: Fonts, text: string): string {
	let out = '';
	for (const ch of text.replace(/≤/g, '<=').replace(/≥/g, '>=')) {
		out += fonts.charset.has(ch.codePointAt(0)!) ? ch : '?';
	}
	return out;
}

function fit(fonts: Fonts, font: PDFFont, text: string, size: number, width: number): string {
	let s = safe(fonts, text);
	if (font.widthOfTextAtSize(s, size) <= width) return s;
	while (s.length > 1 && font.widthOfTextAtSize(s + '…', size) > width) s = s.slice(0, -1);
	return s + '…';
}

function wrap(fonts: Fonts, font: PDFFont, text: string, size: number, width: number, maxLines: number): string[] {
	const words = safe(fonts, text).split(/\s+/).filter(Boolean);
	const lines: string[] = [];
	let line = '';
	for (const w of words) {
		const next = line ? `${line} ${w}` : w;
		if (font.widthOfTextAtSize(next, size) <= width) {
			line = next;
		} else {
			if (line) lines.push(line);
			line = w;
		}
		if (lines.length === maxLines) break;
	}
	if (line && lines.length < maxLines) lines.push(line);
	if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
		lines[maxLines - 1] = fit(fonts, font, lines[maxLines - 1] + ' …', size, width);
	}
	return lines;
}

class CardWriter {
	constructor(
		private page: PDFPage,
		private fonts: Fonts
	) {}

	text(s: string, x: number, y: number, size: number, font: PDFFont = this.fonts.regular, color = INK) {
		this.page.drawText(safe(this.fonts, s), { x, y, size, font, color });
	}

	section(label: string, x: number, y: number, w: number) {
		this.text(label.toUpperCase(), x, y, 7.5, this.fonts.bold);
		this.page.drawLine({ start: { x, y: y - 3 }, end: { x: x + w, y: y - 3 }, thickness: 1.2, color: INK });
	}

	/** A labelled value on a writing line. Empty values leave the line blank. */
	field(label: string, value: string, x: number, y: number, w: number) {
		this.text(label, x, y, 6.5, this.fonts.regular, MUTED);
		if (value)
			this.page.drawText(fit(this.fonts, this.fonts.bold, value, 11, w - 4), {
				x,
				y: y - 13,
				size: 11,
				font: this.fonts.bold
			});
		this.page.drawLine({ start: { x, y: y - 16 }, end: { x: x + w - 6, y: y - 16 }, thickness: 0.6, color: RULE });
	}

	box(label: string, checked: boolean, x: number, y: number, size = 8) {
		this.page.drawRectangle({ x, y: y - 1, width: 8, height: 8, borderColor: INK, borderWidth: 0.9 });
		if (checked) {
			this.page.drawLine({
				start: { x: x + 1.5, y: y + 3 },
				end: { x: x + 3.5, y: y + 0.5 },
				thickness: 1.4,
				color: INK
			});
			this.page.drawLine({
				start: { x: x + 3.5, y: y + 0.5 },
				end: { x: x + 7, y: y + 6.5 },
				thickness: 1.4,
				color: INK
			});
		}
		this.text(label, x + 11, y, size);
	}
}

function drawQr(page: PDFPage, text: string, x: number, y: number, size: number) {
	const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
	const n = qr.modules.size;
	const quiet = 2;
	const cell = size / (n + quiet * 2);
	page.drawRectangle({ x, y, width: size, height: size, color: rgb(1, 1, 1) });
	for (let row = 0; row < n; row++) {
		let run = 0;
		for (let col = 0; col <= n; col++) {
			const dark = col < n && qr.modules.get(row, col);
			if (dark) {
				run++;
				continue;
			}
			if (run) {
				page.drawRectangle({
					x: x + (quiet + col - run) * cell,
					y: y + size - (quiet + row + 1) * cell,
					width: run * cell + 0.05,
					height: cell + 0.05,
					color: INK
				});
				run = 0;
			}
		}
	}
}

function drawCard(page: PDFPage, fonts: Fonts, item: PrintableCard, opts: PrintOptions, bottom: number) {
	const w = new CardWriter(page, fonts);
	const c = item.card;
	const x0 = M;
	const x1 = PAGE_W - M;
	const top = bottom + CARD_H - 22;
	const report = c ? assessCard(c) : null;

	// Header
	w.text(fit(fonts, fonts.regular, opts.clubName, 8.5, 300), x0, top - 6, 8.5, fonts.regular, MUTED);
	w.text('FLIGHT CARD', x0, top - 28, 21, fonts.bold);
	w.text(formatCode(item.id), x0 + 168, top - 28, 21, fonts.mono);
	w.text(
		fit(
			fonts,
			fonts.regular,
			opts.launchName ? `Launch: ${opts.launchName}` : 'Launch / date: ______________________',
			8.5,
			300
		),
		x0,
		top - 42,
		8.5,
		fonts.regular,
		MUTED
	);

	// QR code, top right
	const qrSize = 112;
	drawQr(page, item.qrText, x1 - qrSize + 6, top - qrSize + 6, qrSize);
	w.text('Scan at the RSO table', x1 - qrSize + 19, top - qrSize - 4, 6.5, fonts.regular, MUTED);

	// Left column: flyer and rocket
	const lx = x0;
	const lw = 300;
	let y = top - 62;
	w.section('Flyer', lx, y, lw);
	y -= 16;
	w.field('Name', c?.flyerName ?? '', lx, y, lw);
	y -= 26;
	const org = c ? (ORGS.find((o) => o.value === c.flyerOrg)?.label ?? '') : '';
	w.field('Org', org, lx, y, 70);
	w.field('Member #', c?.memberNo ?? '', lx + 70, y, 100);
	w.field('Certification', c ? CERT_LABELS[c.certLevel].replace('No HPR certification', 'None') : '', lx + 170, y, 85);
	w.field('Under 18', c ? (c.junior ? 'Yes' : 'No') : '', lx + 255, y, 45);
	y -= 30;
	w.section('Rocket', lx, y, lw);
	y -= 16;
	w.field('Rocket name', c?.rocketName ?? '', lx, y, 170);
	w.field('Kit / manufacturer', c?.kit ?? '', lx + 170, y, 130);
	y -= 26;
	w.field('Colors', c?.color ?? '', lx, y, 96);
	w.field('Length', c ? formatLength(c.lengthMm, opts.units) : '', lx + 96, y, 62);
	w.field('Diameter', c ? formatDiameter(c.diameterMm, opts.units) : '', lx + 158, y, 62);
	w.field('Liftoff mass', c ? formatMass(c.massG, opts.units) : '', lx + 220, y, 80);
	y -= 26;
	w.field('Recovery', c ? recoveryLabel(c.recovery) : '', lx, y, 140);
	w.field('Launcher', c ? launcherLabel(c.launcher) : '', lx + 140, y, 160);

	// Right column: motors and flags, below the QR code
	const rx = x0 + 318;
	const rw = x1 - rx;
	y = top - 126;
	w.section('Motors', rx, y, rw);
	y -= 15;
	if (c) {
		const lines = c.motors
			.slice(0, 3)
			.map((m) => `${m.count > 1 ? `${m.count} x ` : ''}${m.designation}${m.impulse ? `  (${m.impulse} N·s)` : ''}`);
		if (c.motors.length > 3) lines.push(`+ ${c.motors.length - 3} more`);
		for (const line of lines) {
			w.text(fit(fonts, fonts.bold, line, 11, rw), rx, y, 11, fonts.bold);
			y -= 13;
		}
		if (report) {
			const imp = report.impulse;
			const total = `${imp.exact ? '' : '<= '}${Math.round(imp.total * 100) / 100} N·s (${imp.motorClass})`;
			const need = report.requiredCert ? `Level ${report.requiredCert}` : 'model rocket';
			w.text(
				fit(
					fonts,
					fonts.regular,
					`Installed ${total} · ${need} · ${formatDistance(report.minDistanceFt, opts.units)} min`,
					7.5,
					rw
				),
				rx,
				y - 1,
				7.5,
				fonts.regular,
				MUTED
			);
		}
		y -= 14;
	} else {
		for (let i = 0; i < 2; i++) {
			page.drawLine({ start: { x: rx, y: y - 3 }, end: { x: x1, y: y - 3 }, thickness: 0.6, color: RULE });
			y -= 15;
		}
		w.text('Stages: ____   Total impulse: ________ N·s', rx, y, 8);
		y -= 14;
	}
	w.box('First flight', c?.firstFlight ?? false, rx, y);
	w.box('Heads-up', c?.headsUp ?? false, rx + 72, y);
	w.box(c?.stages && c.stages > 1 ? `${c.stages} stages` : 'Staged', (c?.stages ?? 1) > 1, rx + 134, y);
	y -= 13;
	w.box(
		c?.certAttempt ? `Level ${c.certAttempt} certification attempt` : 'Certification attempt (level ___)',
		(c?.certAttempt ?? 0) > 0,
		rx,
		y
	);
	y -= 15;
	w.text('Notes', rx, y, 6.5, fonts.regular, MUTED);
	y -= 10;
	if (c?.notes) {
		for (const line of wrap(fonts, fonts.regular, c.notes, 8.5, rw, 2)) {
			w.text(line, rx, y, 8.5);
			y -= 10;
		}
	} else {
		page.drawLine({ start: { x: rx, y: y - 3 }, end: { x: x1, y: y - 3 }, thickness: 0.6, color: RULE });
	}

	// Officer boxes along the bottom
	const by = bottom + 22 + 96;
	const bw = 330;
	page.drawRectangle({ x: x0, y: bottom + 22, width: bw, height: 96, borderColor: INK, borderWidth: 1.2 });
	w.text('RANGE SAFETY', x0 + 8, by - 13, 7.5, fonts.bold);
	const checks = [
		'Stable',
		'Recovery ready',
		'Motor retained',
		'Guides secure',
		'Airframe sound',
		'Electronics safe',
		'Motor matches',
		'Membership seen'
	];
	checks.forEach((label, i) => {
		const col = i % 2;
		const row = Math.floor(i / 2);
		w.box(label, false, x0 + 8 + col * 104, by - 28 - row * 13, 7.5);
	});
	w.text('Initials', x0 + 222, by - 30, 6.5, fonts.regular, MUTED);
	page.drawLine({
		start: { x: x0 + 222, y: by - 50 },
		end: { x: x0 + bw - 10, y: by - 50 },
		thickness: 0.6,
		color: RULE
	});
	w.text('Time', x0 + 222, by - 62, 6.5, fonts.regular, MUTED);
	page.drawLine({
		start: { x: x0 + 222, y: by - 82 },
		end: { x: x0 + bw - 10, y: by - 82 },
		thickness: 0.6,
		color: RULE
	});

	const lx2 = x0 + bw + 10;
	const lw2 = x1 - lx2;
	page.drawRectangle({ x: lx2, y: bottom + 22, width: lw2, height: 96, borderColor: INK, borderWidth: 1.2 });
	w.text('LAUNCH CONTROL', lx2 + 8, by - 13, 7.5, fonts.bold);
	w.field('Pad', '', lx2 + 8, by - 26, 70);
	w.field('Misfires', '', lx2 + 84, by - 26, 60);
	w.field('Time', '', lx2 + 150, by - 26, lw2 - 156);
	w.box('Good', false, lx2 + 8, by - 62, 7.5);
	w.box('Recovery issue', false, lx2 + 56, by - 62, 7.5);
	w.box('CATO', false, lx2 + 134, by - 62, 7.5);
	w.box('Lost', false, lx2 + 8, by - 76, 7.5);
	w.box('Unstable', false, lx2 + 56, by - 76, 7.5);
	w.box('Cert passed', false, lx2 + 134, by - 76, 7.5);

	w.text(
		fit(
			fonts,
			fonts.regular,
			`Padcall${opts.version ? ` ${opts.version}` : ''} · ${opts.fieldUrl.replace(/^https?:\/\//, '')} · card ${formatCode(item.id)} · keep this card with the rocket until it flies`,
			6.5,
			x1 - x0
		),
		x0,
		bottom + 10,
		6.5,
		fonts.regular,
		MUTED
	);
}

/** Render cards two to a page. */
export async function renderCardsPdf(items: PrintableCard[], opts: PrintOptions): Promise<Uint8Array> {
	const doc = await PDFDocument.create();
	doc.setTitle(items.length === 1 ? `Flight card ${formatCode(items[0].id)}` : `${items.length} flight cards`);
	doc.setCreator('Padcall');
	doc.setProducer('Padcall');
	doc.setSubject(opts.clubName);
	const regular = await doc.embedFont(StandardFonts.Helvetica);
	const fonts: Fonts = {
		regular,
		bold: await doc.embedFont(StandardFonts.HelveticaBold),
		mono: await doc.embedFont(StandardFonts.CourierBold),
		charset: new Set(regular.getCharacterSet())
	};

	for (let i = 0; i < items.length; i += 2) {
		const page = doc.addPage([PAGE_W, PAGE_H]);
		drawCard(page, fonts, items[i], opts, CARD_H);
		if (items[i + 1]) drawCard(page, fonts, items[i + 1], opts, 0);
		page.drawLine({
			start: { x: 12, y: CARD_H },
			end: { x: PAGE_W - 12, y: CARD_H },
			thickness: 0.5,
			color: RULE,
			dashArray: [4, 4]
		});
	}
	return doc.save();
}
