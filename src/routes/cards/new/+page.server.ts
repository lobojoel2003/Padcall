import { fail, redirect } from '@sveltejs/kit';
import { normalizeCode } from '#lib/cardcode.ts';
import { publish } from '#lib/server/events.ts';
import { failFrom, readCard } from '#lib/server/forms.ts';
import { createCard, getCard } from '#lib/server/repo.ts';

export const load = async ({ url }) => {
	const paperId = normalizeCode(url.searchParams.get('id') ?? '');
	if (paperId && getCard(paperId)) redirect(303, `/cards/${paperId}`);
	return { title: paperId ? `Transcribe card ${paperId}` : 'New flight card', paperId };
};

export const actions = {
	default: async ({ request }) => {
		const form = await request.formData();
		const { card, errors } = readCard(form);
		if (Object.keys(errors).length) return fail(400, { errors, card });
		const paperId = normalizeCode(String(form.get('paperId') ?? ''));
		let id: string;
		try {
			id = createCard(card, paperId ? { source: 'paper', id: paperId } : { source: 'prep' }).id;
		} catch (e) {
			return failFrom(e, { card });
		}
		publish('card', id);
		redirect(303, `/cards/${id}?created=1`);
	}
};
