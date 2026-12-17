import { error, fail } from '@sveltejs/kit';
import { buildCall } from '#lib/callout.ts';
import { OUTCOMES, type Outcome } from '#lib/types.ts';
import { inputOf, qrDataUrl, qrTextFor } from '#lib/server/cards.ts';
import { publish } from '#lib/server/events.ts';
import { failFrom, text } from '#lib/server/forms.ts';
import { getCard, getSettings, restoreCard, scrubCard, setCertResult, setOutcome } from '#lib/server/repo.ts';

export const load = async ({ params, locals }) => {
	const card = getCard(params.id);
	if (!card) error(404, 'No card with that code. Check the code on the paper card.');
	const settings = getSettings();
	return {
		title: `Card ${card.id}`,
		card,
		qr: card.purged ? null : await qrDataUrl(qrTextFor(card, settings)),
		call: buildCall(inputOf(card), card.padLabel),
		signature: locals.officer ? card.rsoSignature : null
	};
};

function officerOnly(locals: App.Locals) {
	return locals.officer ? null : fail(401, { message: 'Officer sign-in required.' });
}

export const actions = {
	cert: async ({ params, request, locals }) => {
		const denied = officerOnly(locals);
		if (denied) return denied;
		const value = text(await request.formData(), 'result');
		try {
			setCertResult(params.id, value === 'pass' || value === 'fail' ? value : null);
		} catch (e) {
			return failFrom(e);
		}
		publish('card', params.id);
	},
	outcome: async ({ params, request, locals }) => {
		const denied = officerOnly(locals);
		if (denied) return denied;
		const form = await request.formData();
		const outcome = text(form, 'outcome') as Outcome;
		if (!OUTCOMES.some((o) => o.value === outcome)) return fail(400, { message: 'Choose an outcome.' });
		try {
			setOutcome(params.id, outcome, text(form, 'note'));
		} catch (e) {
			return failFrom(e);
		}
		publish('card', params.id);
	},
	scrub: async ({ params, request, locals }) => {
		const denied = officerOnly(locals);
		if (denied) return denied;
		try {
			scrubCard(params.id, text(await request.formData(), 'note'));
		} catch (e) {
			return failFrom(e);
		}
		publish('board', params.id);
	},
	restore: async ({ params, locals }) => {
		const denied = officerOnly(locals);
		if (denied) return denied;
		try {
			restoreCard(params.id);
		} catch (e) {
			return failFrom(e);
		}
		publish('board', params.id);
	}
};
