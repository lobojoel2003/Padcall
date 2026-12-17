import { newCardCode } from '#lib/cardcode.ts';
import { pdfResponse, printCards } from '#lib/server/cards.ts';
import { currentLaunch, getSettings } from '#lib/server/repo.ts';

/** Blank paper cards, each with a unique pre-printed code. */
export const GET = async ({ url }) => {
	const count = Math.min(200, Math.max(1, Math.floor(Number(url.searchParams.get('count')) || 10)));
	const settings = getSettings();
	const base = settings.fieldUrl.replace(/\/+$/, '');
	const items = Array.from({ length: count }, () => {
		const id = newCardCode();
		return { id, card: null, qrText: `${base}/s#id.${id}` };
	});
	return pdfResponse(await printCards(items, settings, currentLaunch()), `blank-flight-cards-${count}.pdf`);
};
