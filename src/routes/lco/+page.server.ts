import { fail } from '@sveltejs/kit';
import { OUTCOMES, type Outcome } from '#lib/types.ts';
import { loadBoard } from '#lib/server/board.ts';
import { publish } from '#lib/server/events.ts';
import { failFrom, text } from '#lib/server/forms.ts';
import {
	currentLaunch,
	getSettings,
	markCalled,
	rackCard,
	recordLaunch,
	recordMisfire,
	scrubCard,
	setRangeStatus,
	unrackCard
} from '#lib/server/repo.ts';

export const load = async () => {
	const launch = currentLaunch();
	return { title: 'Pad board', board: loadBoard(launch, getSettings()) };
};

function run(fn: () => unknown, kind: 'board' | 'range' = 'board') {
	try {
		fn();
	} catch (e) {
		return failFrom(e);
	}
	publish(kind);
	return { ok: true };
}

export const actions = {
	rack: async ({ request }) => {
		const form = await request.formData();
		const padId = Number(form.get('padId'));
		if (!Number.isInteger(padId)) return fail(400, { message: 'Choose a pad.' });
		return run(() => rackCard(text(form, 'cardId'), padId));
	},
	unrack: async ({ request }) => {
		const id = text(await request.formData(), 'cardId');
		return run(() => unrackCard(id));
	},
	called: async ({ request }) => {
		const id = text(await request.formData(), 'cardId');
		return run(() => markCalled(id));
	},
	misfire: async ({ request }) => {
		const id = text(await request.formData(), 'cardId');
		return run(() => recordMisfire(id));
	},
	launched: async ({ request }) => {
		const form = await request.formData();
		const outcome = text(form, 'outcome') as Outcome;
		if (!OUTCOMES.some((o) => o.value === outcome)) return fail(400, { message: 'Choose how the flight went.' });
		return run(() => recordLaunch(text(form, 'cardId'), outcome, text(form, 'note')));
	},
	scrub: async ({ request }) => {
		const form = await request.formData();
		return run(() => scrubCard(text(form, 'cardId'), text(form, 'note')));
	},
	range: async ({ request }) => {
		const status = text(await request.formData(), 'status');
		const launch = currentLaunch();
		if (!launch) return fail(409, { message: 'No launch is open.' });
		if (status !== 'open' && status !== 'hold') return fail(400, { message: 'Unknown range status.' });
		return run(() => setRangeStatus(launch.id, status), 'range');
	}
};
