import type { Call } from './callout';
import type { MotorClass } from './motors';
import type { Card, Pad, Rack } from './types';

/** What the pad board shows for one card. Built on the server. */
export interface BoardCard {
	id: string;
	rocketName: string;
	flyerName: string;
	kit: string;
	motorClass: MotorClass;
	motors: string;
	launcher: Card['launcher'];
	headsUp: boolean;
	firstFlight: boolean;
	certAttempt: number;
	complex: boolean;
	minDistanceFt: number;
	padId: number | null;
	padLabel: string | null;
	calledAt: string | null;
	misfires: number;
	rsoAt: string | null;
	launchedAt: string | null;
	outcome: Card['outcome'];
	call: Call;
}

export interface QueueEntry extends BoardCard {
	/** Pads that can take this flight, best first. */
	suggestions: { padId: number; label: string; reasons: string[] }[];
	/** Why each other pad cannot. */
	rejections: Record<number, string>;
	noPad: string | null;
}

export interface Board {
	racks: Rack[];
	pads: Pad[];
	onPads: BoardCard[];
	queue: QueueEntry[];
	recent: BoardCard[];
}
