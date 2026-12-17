import { error } from '@sveltejs/kit';
import { cardsCsv } from '#lib/server/export.ts';
import { getLaunch, listCards } from '#lib/server/repo.ts';

export const GET = ({ params, url, locals }) => {
	const launch = getLaunch(Number(params.launch));
	if (!launch) error(404, 'No such launch.');
	const personal = url.searchParams.get('personal') === '1';
	if (personal && !locals.officer) error(401, 'Officer sign-in required.');
	const csv = cardsCsv(listCards(launch.id), personal && !launch.purgedAt);
	const slug = `${launch.date}-${launch.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="padcall-${slug}${personal ? '-with-names' : ''}.csv"`,
			'cache-control': 'no-store'
		}
	});
};
