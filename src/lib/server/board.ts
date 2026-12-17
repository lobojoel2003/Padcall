import type { Board, BoardCard, QueueEntry } from '#lib/board.ts';
import { buildCall } from '#lib/callout.ts';
import { needsFromReport, noPadExplanation, suggestPads } from '#lib/pads.ts';
import { assessCard } from '#lib/safety.ts';
import type { Card, ClubSettings, Launch } from '#lib/types.ts';
import { inputOf } from './cards';
import { listCards, listPads, listRacks } from './repo';

function motorsText(card: Card): string {
	return card.motors.map((m) => (m.count > 1 ? `${m.count}×${m.designation}` : m.designation)).join(' + ');
}

export function toBoardCard(card: Card): BoardCard {
	const report = assessCard(inputOf(card), card.verifiedCert ?? undefined);
	return {
		id: card.id,
		rocketName: card.rocketName,
		flyerName: card.flyerName,
		kit: card.kit,
		motorClass: card.motorClass,
		motors: motorsText(card),
		launcher: card.launcher,
		headsUp: card.headsUp || report.complex,
		firstFlight: card.firstFlight,
		certAttempt: card.certAttempt,
		complex: report.complex,
		minDistanceFt: report.minDistanceFt,
		padId: card.padId,
		padLabel: card.padLabel,
		calledAt: card.calledAt,
		misfires: card.misfires,
		rsoAt: card.rsoAt,
		launchedAt: card.launchedAt,
		outcome: card.outcome,
		call: buildCall({ ...inputOf(card), headsUp: card.headsUp || report.complex }, card.padLabel)
	};
}

export function loadBoard(launch: Launch | null, settings: ClubSettings): Board {
	const racks = listRacks();
	const pads = listPads();
	if (!launch) return { racks, pads, onPads: [], queue: [], recent: [] };

	const cards = listCards(launch.id, ['approved', 'racked', 'flown']);
	const racked = cards.filter((c) => c.status === 'racked');
	const occupied = new Set(racked.map((c) => c.padId!).filter(Boolean));
	const rules = { awayCellMinClass: settings.awayCellMinClass, complexToAwayCell: settings.complexToAwayCell };

	const queue = cards
		.filter((c) => c.status === 'approved')
		.sort((a, b) => (a.rsoAt ?? '').localeCompare(b.rsoAt ?? ''))
		.map((card): QueueEntry => {
			const base = toBoardCard(card);
			const report = assessCard(inputOf(card), card.verifiedCert ?? undefined);
			const { suggestions, rejections } = suggestPads(
				needsFromReport(card.launcher, report),
				pads,
				racks,
				occupied,
				rules
			);
			return {
				...base,
				suggestions: suggestions.map((s) => ({ padId: s.pad.id, label: s.pad.label, reasons: s.reasons })),
				rejections: Object.fromEntries(rejections.map((r) => [r.pad.id, r.reason])),
				noPad: suggestions.length ? null : noPadExplanation(rejections)
			};
		});

	const recent = cards
		.filter((c) => c.status === 'flown')
		.sort((a, b) => (b.launchedAt ?? '').localeCompare(a.launchedAt ?? ''))
		.slice(0, 6)
		.map(toBoardCard);

	return { racks, pads, onPads: racked.map(toBoardCard), queue, recent };
}
