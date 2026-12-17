import { beforeEach, describe, expect, it } from 'vitest';
import { emptyCard } from '#lib/card.ts';
import type { CardInput } from '#lib/types.ts';
import { openDb, useDb } from '../db';
import * as repo from '../repo';

const card = (patch: Partial<CardInput> = {}): CardInput => ({
	...emptyCard(),
	flyerName: 'Ada Lovelace',
	flyerOrg: 'NAR',
	memberNo: '1234',
	rocketName: 'Big Red',
	kit: 'Estes Alpha III',
	massG: 60,
	motors: [{ designation: 'C6-5', count: 1 }],
	...patch
});

const approve = (id: string) =>
	repo.inspectCard(id, {
		decision: 'approve',
		rsoName: 'RSO',
		signature: 'data:image/png;base64,AA',
		checklist: null,
		verifiedCert: null,
		reason: ''
	});

beforeEach(() => {
	useDb(openDb(':memory:'));
	repo.seedDefaultRange();
});

describe('launches', () => {
	it('opens one launch at a time', () => {
		repo.openLaunch({ name: 'June', site: 'Field', date: '2026-06-06', waiverFt: 5000 });
		expect(() => repo.openLaunch({ name: 'July', site: '', date: '2026-07-04', waiverFt: null })).toThrow(
			/Close the current launch/
		);
		expect(repo.currentLaunch()?.name).toBe('June');
	});

	it('refuses cards when no launch is open', () => {
		expect(() => repo.createCard(card())).toThrow(/No launch is open/);
	});
});

describe('card lifecycle', () => {
	beforeEach(() => {
		repo.openLaunch({ name: 'June', site: 'Field', date: '2026-06-06', waiverFt: null });
	});

	it('moves a card from submission to flight', () => {
		const c = repo.createCard(card());
		expect(c.status).toBe('submitted');
		expect(c.motorClass).toBe('C');
		expect(c.id).toMatch(/^[0-9A-Z]{6}$/);

		approve(c.id);
		const pad = repo.listPads()[0];
		const racked = repo.rackCard(c.id, pad.id);
		expect(racked.status).toBe('racked');
		expect(racked.padLabel).toBe('A1');

		expect(repo.recordMisfire(c.id).misfires).toBe(1);
		expect(repo.markCalled(c.id).calledAt).not.toBeNull();
		const flown = repo.recordLaunch(c.id, 'nominal', '');
		expect(flown.status).toBe('flown');
		expect(flown.padId).toBeNull();
		expect(flown.padLabel).toBe('A1');
	});

	it('keeps one rocket per pad', () => {
		const a = repo.createCard(card());
		const b = repo.createCard(card({ flyerName: 'Grace' }));
		approve(a.id);
		approve(b.id);
		const pad = repo.listPads()[0];
		repo.rackCard(a.id, pad.id);
		expect(() => repo.rackCard(b.id, pad.id)).toThrow(/already has a rocket/);
	});

	it('only racks inspected cards', () => {
		const c = repo.createCard(card());
		expect(() => repo.rackCard(c.id, repo.listPads()[0].id)).toThrow(/passed the safety check/);
	});

	it('sends edited cards back to the RSO', () => {
		const c = repo.createCard(card());
		approve(c.id);
		const edited = repo.updateCard(c.id, card({ motors: [{ designation: 'D12-5', count: 1 }] }));
		expect(edited.status).toBe('submitted');
		expect(edited.motorClass).toBe('D');
		expect(edited.rsoAt).toBeNull();
	});

	it('records rejections', () => {
		const c = repo.createCard(card());
		const r = repo.inspectCard(c.id, {
			decision: 'reject',
			rsoName: 'RSO',
			signature: null,
			checklist: null,
			verifiedCert: null,
			reason: 'Fin loose'
		});
		expect(r.status).toBe('rejected');
		expect(r.rsoReason).toBe('Fin loose');
		expect(r.wasRejected).toBe(true);
	});

	it('imports a scanned card once and tolerates re-scans', () => {
		const first = repo.importCard('K7Q4M2', card());
		expect(first.kind).toBe('created');
		expect(first.card.source).toBe('home');
		expect(repo.importCard('K7Q4M2', card()).kind).toBe('existing');
		expect(repo.importCard('K7Q4M2', card({ rocketName: 'Bigger Red' })).kind).toBe('updated');
		approve('K7Q4M2');
		expect(repo.importCard('K7Q4M2', card({ rocketName: 'Changed again' })).kind).toBe('existing');
	});

	it('refuses cards from an earlier launch', () => {
		repo.importCard('K7Q4M2', card());
		repo.closeLaunch(repo.currentLaunch()!.id);
		repo.openLaunch({ name: 'July', site: '', date: '2026-07-04', waiverFt: null });
		expect(() => repo.importCard('K7Q4M2', card())).toThrow(/earlier launch/);
	});

	it('scrubs racked cards when the launch closes', () => {
		const c = repo.createCard(card());
		approve(c.id);
		repo.rackCard(c.id, repo.listPads()[0].id);
		repo.closeLaunch(c.launchId);
		expect(repo.getCard(c.id)?.status).toBe('scrubbed');
	});

	it('counts flyers pseudonymously', () => {
		const a = repo.createCard(card());
		const b = repo.createCard(card({ flyerName: 'A. Lovelace' })); // same member number
		const c = repo.createCard(card({ flyerName: 'Grace Hopper', memberNo: '99' }));
		const keys = repo.flightRows(a.launchId).map((r) => r.flyerKey);
		expect(keys[0]).toBe(keys[1]);
		expect(keys[0]).not.toBe(keys[2]);
		expect(keys.every((k) => k && !k.includes('1234'))).toBe(true);
		expect([b, c]).toHaveLength(2);
	});
});

describe('retention purge', () => {
	it('removes personal data and keeps statistics', () => {
		const launch = repo.openLaunch({ name: 'June', site: 'Field', date: '2026-06-06', waiverFt: null });
		const c = repo.createCard(card({ notes: 'call me Ada' }));
		approve(c.id);
		repo.rackCard(c.id, repo.listPads()[0].id);
		repo.recordLaunch(c.id, 'nominal', 'Ada was happy');
		repo.closeLaunch(launch.id);

		expect(repo.purgeDue(30, new Date())).toEqual([]);
		const later = new Date(Date.now() + 31 * 86_400_000);
		expect(repo.purgeDue(30, later)).toEqual([launch.id]);

		const purged = repo.getCard(c.id)!;
		expect(purged.purged).toBe(true);
		expect(purged.flyerName).toBe('');
		expect(purged.memberNo).toBe('');
		expect(purged.rocketName).toBe('');
		expect(purged.notes).toBe('');
		expect(purged.rsoName).toBeNull();
		expect(purged.rsoSignature).toBeNull();
		expect(purged.outcomeNote).toBeNull();
		expect(purged.motorClass).toBe('C');
		expect(purged.outcome).toBe('nominal');
		expect(repo.getLaunch(launch.id)?.purgedAt).not.toBeNull();
		expect(repo.flightRows(launch.id)[0].flyerKey).not.toBeNull();
		expect(repo.purgeDue(30, later)).toEqual([]);
		expect(() => repo.reopenLaunch(launch.id)).toThrow(/purged/);
	});

	it('keeps data forever when retention is off', () => {
		const launch = repo.openLaunch({ name: 'June', site: '', date: '2026-06-06', waiverFt: null });
		repo.closeLaunch(launch.id);
		expect(repo.purgeDue(null, new Date(Date.now() + 1e12))).toEqual([]);
	});
});

describe('range layout', () => {
	it('seeds a default range once', () => {
		repo.seedDefaultRange();
		expect(repo.listRacks()).toHaveLength(4);
		expect(repo.listPads().map((p) => p.label)).toContain('D1');
	});

	it('does not re-seed a range the club emptied', () => {
		for (const rack of repo.listRacks()) repo.deleteRack(rack.id);
		repo.seedDefaultRange();
		expect(repo.listRacks()).toHaveLength(0);
	});

	it('rejects duplicate pad labels', () => {
		const rack = repo.listRacks()[0];
		expect(() =>
			repo.savePad({ rackId: rack.id, label: 'a1', launcher: 'rod-1/8', maxClass: 'G', enabled: true, sort: 9 })
		).toThrow(/already in use/);
	});

	it('will not delete a pad with a rocket on it', () => {
		repo.openLaunch({ name: 'June', site: '', date: '2026-06-06', waiverFt: null });
		const c = repo.createCard(card());
		approve(c.id);
		const pad = repo.listPads()[0];
		repo.rackCard(c.id, pad.id);
		expect(() => repo.deletePad(pad.id)).toThrow(/rocket is on this pad/);
	});
});

describe('settings', () => {
	it('merges stored settings over defaults', () => {
		expect(repo.getSettings().units).toBe('imperial');
		repo.saveSettings({ clubName: 'High Desert', units: 'metric' });
		expect(repo.getSettings()).toMatchObject({ clubName: 'High Desert', units: 'metric', retentionDays: 30 });
	});
});
