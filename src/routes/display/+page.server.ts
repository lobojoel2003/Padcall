import { loadBoard } from '#lib/server/board.ts';
import { currentLaunch, getSettings, recentActivity } from '#lib/server/repo.ts';

/** Read-only range display for a big screen or the spectator line. */
export const load = async () => {
	const launch = currentLaunch();
	const board = loadBoard(launch, getSettings());
	const lastCall = board.onPads
		.filter((c) => c.calledAt)
		.sort((a, b) => (b.calledAt ?? '').localeCompare(a.calledAt ?? ''))[0];
	return {
		title: 'Range display',
		board: { ...board, queue: [] },
		waiting: board.queue.length,
		lastCall: lastCall ? { pad: lastCall.padLabel, text: lastCall.call.text, at: lastCall.calledAt } : null,
		activity: launch ? recentActivity(launch.id, 6) : []
	};
};
