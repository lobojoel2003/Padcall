import { currentLaunch, listCards } from '#lib/server/repo.ts';

export const load = async () => {
	const launch = currentLaunch();
	const cards = launch ? listCards(launch.id, ['submitted', 'rejected', 'approved']) : [];
	return {
		title: 'RSO table',
		waiting: cards.filter((c) => c.status === 'submitted'),
		rejected: cards.filter((c) => c.status === 'rejected'),
		passed: cards
			.filter((c) => c.status === 'approved')
			.sort((a, b) => (b.rsoAt ?? '').localeCompare(a.rsoAt ?? ''))
			.slice(0, 8)
	};
};
