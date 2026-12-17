import { error, fail, redirect } from '@sveltejs/kit';
import { assessCard } from '#lib/safety.ts';
import { RSO_CHECKS, type CertLevel, type RsoChecklist } from '#lib/types.ts';
import { inputOf } from '#lib/server/cards.ts';
import { publish } from '#lib/server/events.ts';
import { failFrom, text } from '#lib/server/forms.ts';
import { getCard, getSettings, inspectCard } from '#lib/server/repo.ts';

export const load = async ({ params }) => {
	const card = getCard(params.id);
	if (!card) error(404, 'No card with that code.');
	return { title: `Inspect ${card.id}`, card };
};

function readChecklist(form: FormData): RsoChecklist {
	return Object.fromEntries(RSO_CHECKS.map((c) => [c.key, form.get(c.key) === 'on'])) as unknown as RsoChecklist;
}

function readCert(form: FormData): CertLevel | null {
	const v = Number(form.get('verifiedCert'));
	return v === 0 || v === 1 || v === 2 || v === 3 ? v : null;
}

function readSignature(form: FormData): string | null {
	const sig = String(form.get('signature') ?? '');
	return sig.startsWith('data:image/png;base64,') && sig.length < 200_000 ? sig : null;
}

export const actions = {
	approve: async ({ params, request }) => {
		const form = await request.formData();
		const card = getCard(params.id);
		if (!card) error(404, 'No card with that code.');
		const settings = getSettings();
		const rsoName = text(form, 'rsoName', 60);
		const checklist = readChecklist(form);
		const verifiedCert = readCert(form);
		const signature = readSignature(form);

		if (!rsoName) return fail(400, { message: 'Enter your name or initials.' });
		if (!Object.values(checklist).every(Boolean))
			return fail(400, { message: 'Tick every inspection item before passing the rocket.' });
		if (settings.requireSignature && !signature) return fail(400, { message: 'Sign the card to pass it.' });
		const report = assessCard(inputOf(card), verifiedCert ?? undefined);
		if (!report.flyable)
			return fail(400, { message: 'The safety summary shows a problem. Fix the card or send it back.' });

		try {
			inspectCard(card.id, { decision: 'approve', rsoName, signature, checklist, verifiedCert, reason: '' });
		} catch (e) {
			return failFrom(e);
		}
		publish('card', card.id);
		redirect(303, `/rso?done=${card.id}&result=approved`);
	},
	reject: async ({ params, request }) => {
		const form = await request.formData();
		const reason = text(form, 'reason', 200);
		const rsoName = text(form, 'rsoName', 60);
		if (!reason) return fail(400, { message: 'Say what needs fixing so the flyer knows.' });
		try {
			inspectCard(params.id, {
				decision: 'reject',
				rsoName: rsoName || 'RSO',
				signature: readSignature(form),
				checklist: readChecklist(form),
				verifiedCert: readCert(form),
				reason
			});
		} catch (e) {
			return failFrom(e);
		}
		publish('card', params.id);
		redirect(303, `/rso?done=${params.id}&result=rejected`);
	}
};
