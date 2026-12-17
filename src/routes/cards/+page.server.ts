import { currentLaunch, listCards } from '#lib/server/repo.ts';

export const load = async () => {
	const launch = currentLaunch();
	return { title: 'Cards', cards: launch ? listCards(launch.id) : [] };
};
