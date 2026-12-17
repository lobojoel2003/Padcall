import QRCode from 'qrcode';
import { BUILD } from '#lib/build.ts';
import { cardUrl, encodeCard } from '#lib/cardcode.ts';
import { renderCardsPdf, type PrintableCard } from '#lib/pdf.ts';
import type { Card, CardInput, ClubSettings, Launch } from '#lib/types.ts';

/** Only the fields a flyer writes, for re-encoding a stored card. */
export function inputOf(card: Card): CardInput {
	return {
		flyerName: card.flyerName,
		flyerOrg: card.flyerOrg,
		memberNo: card.memberNo,
		certLevel: card.certLevel,
		junior: card.junior,
		rocketName: card.rocketName,
		kit: card.kit,
		color: card.color,
		lengthMm: card.lengthMm,
		diameterMm: card.diameterMm,
		massG: card.massG,
		recovery: card.recovery,
		launcher: card.launcher,
		motors: card.motors,
		stages: card.stages,
		firstFlight: card.firstFlight,
		headsUp: card.headsUp,
		certAttempt: card.certAttempt,
		notes: card.notes
	};
}

export function qrTextFor(card: Card, settings: ClubSettings): string {
	return cardUrl(settings.fieldUrl, encodeCard(card.id, inputOf(card)));
}

/** The card's QR code as an SVG data URL, for an <img>. */
export async function qrDataUrl(text: string): Promise<string> {
	const svg = await QRCode.toString(text, {
		type: 'svg',
		errorCorrectionLevel: 'M',
		margin: 2,
		color: { dark: '#000000', light: '#ffffff' }
	});
	return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

export function pdfResponse(bytes: Uint8Array, filename: string): Response {
	return new Response(bytes as unknown as BodyInit, {
		headers: {
			'content-type': 'application/pdf',
			'content-disposition': `inline; filename="${filename}"`,
			'cache-control': 'no-store'
		}
	});
}

export function printCards(items: PrintableCard[], settings: ClubSettings, launch: Launch | null): Promise<Uint8Array> {
	return renderCardsPdf(items, {
		clubName: settings.clubName,
		launchName: launch ? `${launch.name} · ${launch.date}` : undefined,
		units: settings.units,
		fieldUrl: settings.fieldUrl,
		version: `v${BUILD.version}`
	});
}
