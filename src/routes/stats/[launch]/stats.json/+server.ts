import { error, json } from '@sveltejs/kit';
import { flightRows, getLaunch, getSettings } from '#lib/server/repo.ts';
import { buildSyncPayload } from '#lib/server/sync.ts';

/** The same anonymous payload the club-website sync sends. */
export const GET = ({ params }) => {
	const launch = getLaunch(Number(params.launch));
	if (!launch) error(404, 'No such launch.');
	return json(buildSyncPayload(launch, getSettings(), flightRows(launch.id)), {
		headers: { 'cache-control': 'no-store' }
	});
};
