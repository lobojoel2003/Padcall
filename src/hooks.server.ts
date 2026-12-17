import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { SESSION_COOKIE, hasPin, verifySession } from '#lib/server/auth.ts';
import { db } from '#lib/server/db.ts';
import { seedDefaultRange } from '#lib/server/repo.ts';
import { startScheduler } from '#lib/server/scheduler.ts';

/** Pages and endpoints that need an officer session once a PIN is set. */
const OFFICER_ONLY = ['/rso', '/lco', '/settings', '/api/officer'];

export const init: ServerInit = () => {
	db();
	seedDefaultRange();
	if (process.env.PADCALL_DISABLE_SCHEDULER !== '1') startScheduler();
};

export const handle: Handle = async ({ event, resolve }) => {
	const pinSet = hasPin();
	event.locals.pinSet = pinSet;
	event.locals.officer = !pinSet || verifySession(event.cookies.get(SESSION_COOKIE));

	const path = event.url.pathname;
	if (!event.locals.officer && OFFICER_ONLY.some((p) => path === p || path.startsWith(`${p}/`))) {
		if (event.request.method === 'GET' && !path.startsWith('/api/')) {
			redirect(303, `/login?next=${encodeURIComponent(path + event.url.search)}`);
		}
		return new Response(JSON.stringify({ message: 'Officer sign-in required' }), {
			status: 401,
			headers: { 'content-type': 'application/json' }
		});
	}

	const response = await resolve(event);
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('referrer-policy', 'same-origin');
	response.headers.set('x-frame-options', 'SAMEORIGIN');
	response.headers.set('permissions-policy', 'camera=(self), microphone=(), geolocation=()');
	return response;
};
