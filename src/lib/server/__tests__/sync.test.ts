import { describe, expect, it, vi } from 'vitest';
import { buildSyncPayload, pushStats } from '../sync';
import { DEFAULT_SETTINGS } from '../repo';
import type { FlightRow } from '#lib/stats.ts';

const launch = {
	id: 1,
	name: 'June',
	site: 'Field',
	date: '2026-06-06',
	waiverFt: null,
	openedAt: 'x',
	closedAt: 'y',
	purgedAt: null,
	syncedAt: null,
	rangeStatus: 'closed' as const
};
const row: FlightRow = {
	status: 'flown',
	motorClass: 'H',
	totalImpulse: 176.123,
	impulseExact: true,
	motorCount: 1,
	stages: 1,
	massG: 1200.4,
	recovery: 'parachute',
	kit: 'LOC IV',
	padLabel: 'B2',
	launchedAt: '2026-06-06T10:00:00Z',
	outcome: 'nominal',
	misfires: 0,
	certAttempt: 1,
	certResult: 'pass',
	junior: false,
	firstFlight: true,
	flyerKey: 'secret-key',
	rejected: false
};

describe('buildSyncPayload', () => {
	it('contains statistics and no personal keys', () => {
		const p = buildSyncPayload(launch, DEFAULT_SETTINGS, [row, { ...row, status: 'rejected' }]);
		expect(p.schema).toBe('padcall.launch-stats/v1');
		expect(p.flights).toHaveLength(1);
		expect(p.flights[0].totalImpulse).toBe(176.12);
		expect(p.stats.certs).toEqual([{ level: 1, attempts: 1, passes: 1 }]);
		expect(JSON.stringify(p)).not.toContain('secret-key');
	});
});

describe('pushStats', () => {
	const payload = buildSyncPayload(launch, DEFAULT_SETTINGS, [row]);

	it('posts with a bearer token', async () => {
		const fetchImpl = vi.fn(async () => new Response('{}', { status: 201 }));
		const res = await pushStats(
			'https://club.example/api/padcall',
			'tok',
			payload,
			fetchImpl as unknown as typeof fetch
		);
		expect(res.ok).toBe(true);
		const [, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
		expect((init.headers as Record<string, string>).authorization).toBe('Bearer tok');
	});

	it('reports failures without throwing', async () => {
		const down = vi.fn(async () => {
			throw new TypeError('fetch failed');
		});
		expect((await pushStats('https://club.example', null, payload, down as unknown as typeof fetch)).message).toMatch(
			/could not be reached/
		);
		const denied = vi.fn(async () => new Response('', { status: 403, statusText: 'Forbidden' }));
		expect((await pushStats('https://club.example', null, payload, denied as unknown as typeof fetch)).status).toBe(
			403
		);
		expect((await pushStats('ftp://x', null, payload)).ok).toBe(false);
	});
});
