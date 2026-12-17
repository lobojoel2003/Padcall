import { fail } from '@sveltejs/kit';
import { computeStats } from '#lib/stats.ts';
import { publish } from '#lib/server/events.ts';
import { text } from '#lib/server/forms.ts';
import { flightRows, getLaunch, getSecret, getSettings, listLaunches, markSynced } from '#lib/server/repo.ts';
import { buildSyncPayload, pushStats } from '#lib/server/sync.ts';

export const load = async ({ url }) => {
	const launches = listLaunches();
	const requested = Number(url.searchParams.get('launch'));
	const launch = launches.find((l) => l.id === requested) ?? launches.find((l) => !l.closedAt) ?? launches[0] ?? null;
	const allTime = url.searchParams.get('launch') === 'all';
	const settings = getSettings();
	const rows = flightRows(allTime ? null : (launch?.id ?? -1));
	const purgeAt =
		launch?.closedAt && !launch.purgedAt && settings.retentionDays != null
			? new Date(new Date(launch.closedAt).getTime() + settings.retentionDays * 86_400_000).toISOString()
			: null;
	return {
		title: 'Stats',
		launches: launches.map((l) => ({ id: l.id, name: l.name, date: l.date, closedAt: l.closedAt })),
		selected: allTime ? null : launch,
		allTime,
		stats: computeStats(rows),
		purgeAt,
		syncConfigured: Boolean(settings.syncUrl)
	};
};

export const actions = {
	sync: async ({ request, locals }) => {
		if (!locals.officer) return fail(401, { message: 'Officer sign-in required.' });
		const id = Number(text(await request.formData(), 'launchId'));
		const launch = getLaunch(id);
		if (!launch) return fail(404, { message: 'No such launch.' });
		const settings = getSettings();
		if (!settings.syncUrl) return fail(400, { message: 'Set the club website address in Settings first.' });
		const result = await pushStats(
			settings.syncUrl,
			getSecret('syncToken'),
			buildSyncPayload(launch, settings, flightRows(id))
		);
		if (!result.ok) return fail(502, { message: result.message });
		markSynced(id);
		publish('launch');
		return { synced: result.message };
	}
};
