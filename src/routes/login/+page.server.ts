import { fail, redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, checkPin, clearFailures, createSession, recordFailure, throttled } from '#lib/server/auth.ts';

function safeNext(next: string | null): string {
	return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export const load = async ({ url, locals }) => {
	if (locals.officer && locals.pinSet) redirect(303, safeNext(url.searchParams.get('next')));
	return { title: 'Officer sign-in', next: safeNext(url.searchParams.get('next')) };
};

export const actions = {
	login: async ({ request, cookies, url, getClientAddress }) => {
		const address = getClientAddress();
		const form = await request.formData();
		const pin = String(form.get('pin') ?? '');
		const next = safeNext(String(form.get('next') ?? '') || url.searchParams.get('next'));
		if (throttled(address)) return fail(429, { message: 'Too many attempts. Wait five minutes and try again.', next });
		if (!checkPin(pin)) {
			recordFailure(address);
			return fail(401, { message: 'That PIN is not right.', next });
		}
		clearFailures(address);
		const { token, maxAge } = createSession();
		cookies.set(SESSION_COOKIE, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: url.protocol === 'https:',
			maxAge
		});
		redirect(303, next);
	},
	logout: async ({ cookies }) => {
		cookies.delete(SESSION_COOKIE, { path: '/' });
		redirect(303, '/');
	}
};
