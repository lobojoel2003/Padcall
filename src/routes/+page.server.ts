import { fail } from '@sveltejs/kit';
import { publish } from '#lib/server/events.ts';
import { failFrom, text } from '#lib/server/forms.ts';
import { currentLaunch, openLaunch, recentActivity, statusCounts } from '#lib/server/repo.ts';

export const load = async () => {
	const launch = currentLaunch();
	return {
		counts: launch ? statusCounts(launch.id) : null,
		activity: launch ? recentActivity(launch.id, 10) : [],
		today: new Date().toISOString().slice(0, 10)
	};
};

export const actions = {
	open: async ({ request, locals }) => {
		if (!locals.officer) return fail(401, { message: 'Officer sign-in required.' });
		const form = await request.formData();
		const name = text(form, 'name', 80);
		const date = text(form, 'date', 10);
		if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, { message: 'Give the launch a name and date.' });
		const waiver = Number(form.get('waiverFt'));
		try {
			openLaunch({
				name,
				date,
				site: text(form, 'site', 80),
				waiverFt: Number.isFinite(waiver) && waiver > 0 ? waiver : null
			});
		} catch (e) {
			return failFrom(e);
		}
		publish('launch');
	}
};
