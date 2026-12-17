import { BUILD } from '#lib/build.ts';
import { currentLaunch, getSettings } from '#lib/server/repo.ts';

export const load = async ({ locals }) => {
	return {
		settings: getSettings(),
		launch: currentLaunch(),
		officer: locals.officer,
		pinSet: locals.pinSet,
		build: BUILD
	};
};
