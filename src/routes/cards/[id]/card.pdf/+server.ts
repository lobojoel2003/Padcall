import { error } from '@sveltejs/kit';
import { getCard, getLaunch, getSettings } from '#lib/server/repo.ts';
import { inputOf, pdfResponse, printCards, qrTextFor } from '#lib/server/cards.ts';

export const GET = async ({ params }) => {
	const card = getCard(params.id);
	if (!card) error(404, 'No card with that code.');
	if (card.purged) error(410, 'Personal data for this card has been purged.');
	const settings = getSettings();
	const bytes = await printCards(
		[{ id: card.id, card: inputOf(card), qrText: qrTextFor(card, settings) }],
		settings,
		getLaunch(card.launchId)
	);
	return pdfResponse(bytes, `flight-card-${card.id}.pdf`);
};
