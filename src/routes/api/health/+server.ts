import { json } from '@sveltejs/kit';
import { BUILD } from '#lib/build.ts';
import { db } from '#lib/server/db.ts';
import { currentLaunch } from '#lib/server/repo.ts';

export const GET = () => {
	let database = 'ok';
	try {
		db().prepare('SELECT 1').get();
	} catch {
		database = 'error';
	}
	const launch = currentLaunch();
	return json(
		{
			ok: database === 'ok',
			name: 'padcall',
			version: BUILD.version,
			build: BUILD.number,
			commit: BUILD.commit,
			builtAt: BUILD.date,
			database,
			launch: launch ? { id: launch.id, name: launch.name, rangeStatus: launch.rangeStatus } : null
		},
		{ status: database === 'ok' ? 200 : 503, headers: { 'cache-control': 'no-store' } }
	);
};
