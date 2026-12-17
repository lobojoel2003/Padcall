import { fail } from '@sveltejs/kit';
import { isMotorClass } from '#lib/motors.ts';
import { PAD_LAUNCHERS, type ClubSettings, type PadLauncher } from '#lib/types.ts';
import { SESSION_COOKIE, createSession, setPin, validPinFormat } from '#lib/server/auth.ts';
import { publish } from '#lib/server/events.ts';
import { failFrom, text } from '#lib/server/forms.ts';
import {
	closeLaunch,
	currentLaunch,
	deletePad,
	deleteRack,
	getSecret,
	listLaunches,
	listPads,
	listRacks,
	openLaunch,
	purgeLaunch,
	reopenLaunch,
	saveRack,
	savePad,
	saveSettings,
	setSecret
} from '#lib/server/repo.ts';

export const load = async () => {
	return {
		title: 'Settings',
		launches: listLaunches(),
		racks: listRacks(),
		pads: listPads(),
		syncTokenSet: getSecret('syncToken') !== null,
		dbPath: process.env.PADCALL_DB || 'data/padcall.db',
		today: new Date().toISOString().slice(0, 10)
	};
};

function int(form: FormData, key: string): number | null {
	const raw = String(form.get(key) ?? '').trim();
	if (raw === '') return null;
	const n = Number(raw);
	return Number.isFinite(n) ? Math.round(n) : null;
}

function guarded<T>(fn: () => T, kind: Parameters<typeof publish>[0] = 'settings') {
	try {
		fn();
	} catch (e) {
		return failFrom(e);
	}
	publish(kind);
	return { saved: true };
}

export const actions = {
	club: async ({ request }) => {
		const form = await request.formData();
		const clubName = text(form, 'clubName', 80);
		if (!clubName) return fail(400, { message: 'The club needs a name.' });
		let fieldUrl = text(form, 'fieldUrl', 200).replace(/\/+$/, '');
		try {
			const u = new URL(fieldUrl);
			if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error();
			fieldUrl = u.origin;
		} catch {
			return fail(400, { message: 'The field address must look like http://padcall.local' });
		}
		const keep = form.get('keepForever') === 'on';
		const retention = int(form, 'retentionDays');
		const away = text(form, 'awayCellMinClass');
		const rate = Number(form.get('speechRate'));
		const patch: Partial<ClubSettings> = {
			clubName,
			site: text(form, 'site', 80),
			units: form.get('units') === 'metric' ? 'metric' : 'imperial',
			fieldUrl,
			retentionDays: keep ? null : Math.min(3650, Math.max(0, retention ?? 30)),
			awayCellMinClass: isMotorClass(away) ? away : 'L',
			complexToAwayCell: form.get('complexToAwayCell') === 'on',
			requireSignature: form.get('requireSignature') === 'on',
			speechRate: Number.isFinite(rate) ? Math.min(1.5, Math.max(0.6, rate)) : 1
		};
		saveSettings(patch);
		publish('settings');
		return { saved: true, section: 'club' };
	},

	openLaunch: async ({ request }) => {
		const form = await request.formData();
		const name = text(form, 'name', 80);
		const date = text(form, 'date', 10);
		if (!name || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, { message: 'Give the launch a name and date.' });
		const waiver = int(form, 'waiverFt');
		return guarded(
			() => openLaunch({ name, date, site: text(form, 'site', 80), waiverFt: waiver && waiver > 0 ? waiver : null }),
			'launch'
		);
	},
	closeLaunch: async () => {
		const launch = currentLaunch();
		if (!launch) return fail(409, { message: 'No launch is open.' });
		return guarded(() => closeLaunch(launch.id), 'launch');
	},
	reopenLaunch: async ({ request }) => {
		const id = int(await request.formData(), 'id');
		return guarded(() => reopenLaunch(id ?? -1), 'launch');
	},
	purgeLaunch: async ({ request }) => {
		const form = await request.formData();
		const id = int(form, 'id') ?? -1;
		const launch = listLaunches().find((l) => l.id === id);
		if (!launch) return fail(404, { message: 'No such launch.' });
		if (!launch.closedAt) return fail(409, { message: 'Close the launch before purging it.' });
		if (form.get('confirm') !== 'on') return fail(400, { message: 'Tick the box to confirm the purge.' });
		return guarded(() => purgeLaunch(id), 'launch');
	},

	saveRack: async ({ request }) => {
		const form = await request.formData();
		const name = text(form, 'name', 40);
		const distanceFt = int(form, 'distanceFt');
		if (!name || !distanceFt || distanceFt < 1)
			return fail(400, { message: 'A rack needs a name and a distance in feet.' });
		return guarded(() =>
			saveRack({
				id: int(form, 'id') ?? undefined,
				name,
				distanceFt,
				awayCell: form.get('awayCell') === 'on',
				sort: int(form, 'sort') ?? 0
			})
		);
	},
	deleteRack: async ({ request }) => {
		const id = int(await request.formData(), 'id') ?? -1;
		return guarded(() => deleteRack(id));
	},

	savePad: async ({ request }) => {
		const form = await request.formData();
		const label = text(form, 'label', 8).toUpperCase();
		const launcher = text(form, 'launcher') as PadLauncher;
		const maxClass = text(form, 'maxClass');
		const rackId = int(form, 'rackId');
		if (!label || !rackId) return fail(400, { message: 'A pad needs a label.' });
		if (!PAD_LAUNCHERS.some((l) => l.value === launcher)) return fail(400, { message: 'Choose a launcher.' });
		if (!isMotorClass(maxClass)) return fail(400, { message: 'Choose a class limit.' });
		return guarded(() =>
			savePad({
				id: int(form, 'id') ?? undefined,
				rackId,
				label,
				launcher,
				maxClass,
				enabled: form.get('enabled') === 'on',
				sort: int(form, 'sort') ?? 0
			})
		);
	},
	deletePad: async ({ request }) => {
		const id = int(await request.formData(), 'id') ?? -1;
		return guarded(() => deletePad(id));
	},

	pin: async ({ request, cookies, url }) => {
		const form = await request.formData();
		if (form.get('remove') === '1') {
			setPin(null);
			return { saved: true, section: 'pin' };
		}
		const pin = String(form.get('pin') ?? '');
		if (!validPinFormat(pin)) return fail(400, { message: 'Use 4 to 12 digits for the PIN.', section: 'pin' });
		if (pin !== String(form.get('confirm') ?? ''))
			return fail(400, { message: 'The two PINs do not match.', section: 'pin' });
		setPin(pin);
		// Setting the PIN signs every device out; keep this one signed in.
		const { token, maxAge } = createSession();
		cookies.set(SESSION_COOKIE, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: url.protocol === 'https:',
			maxAge
		});
		return { saved: true, section: 'pin' };
	},

	sync: async ({ request }) => {
		const form = await request.formData();
		const url = text(form, 'syncUrl', 300);
		if (url) {
			try {
				const u = new URL(url);
				if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error();
			} catch {
				return fail(400, { message: 'The club website address must be an http(s) URL.', section: 'sync' });
			}
		}
		saveSettings({ syncUrl: url });
		const token = String(form.get('syncToken') ?? '').trim();
		if (form.get('clearToken') === 'on') setSecret('syncToken', null);
		else if (token) setSecret('syncToken', token.slice(0, 500));
		return { saved: true, section: 'sync' };
	}
};
