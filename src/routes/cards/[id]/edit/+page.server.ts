import { error, fail, redirect } from '@sveltejs/kit';
import { inputOf } from '#lib/server/cards.ts';
import { publish } from '#lib/server/events.ts';
import { failFrom, readCard } from '#lib/server/forms.ts';
import { getCard, updateCard } from '#lib/server/repo.ts';

const EDITABLE = ['submitted', 'rejected', 'approved'];

export const load = async ({ params }) => {
	const card = getCard(params.id);
	if (!card) error(404, 'No card with that code.');
	if (!EDITABLE.includes(card.status)) redirect(303, `/cards/${card.id}`);
	return { title: `Edit card ${card.id}`, card, input: inputOf(card) };
};

export const actions = {
	default: async ({ params, request }) => {
		const { card, errors } = readCard(await request.formData());
		if (Object.keys(errors).length) return fail(400, { errors, card });
		try {
			updateCard(params.id, card);
		} catch (e) {
			return failFrom(e, { card });
		}
		publish('card', params.id);
		redirect(303, `/cards/${params.id}?updated=1`);
	}
};
