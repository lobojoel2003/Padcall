/// <reference lib="webworker" />
/**
 * Offline support. The field computer is on a local hotspot, so "offline"
 * usually means a phone that has wandered out of Wi-Fi range. App code and
 * icons are cached at install; pages are fetched fresh and the last good
 * copy is shown when the network is gone.
 */
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

const STATIC = `padcall-static-${version}`;
const PAGES = `padcall-pages-${version}`;
const PRECACHE = [...immutable.map((f) => f.path), ...assets.map((f) => f.path)];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(STATIC)
			.then((cache) => cache.addAll(PRECACHE))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((k) => k !== STATIC && k !== PAGES).map((k) => caches.delete(k))))
			.then(() => self.clients.claim())
	);
});

const OFFLINE_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline · Padcall</title>
<body style="font:600 18px system-ui;margin:0;padding:32px;background:#fff;color:#000">
<h1 style="font-weight:900">No connection to the field computer</h1>
<p>Move closer to the launch control table, or check that this device is on the Padcall Wi-Fi.</p>
<p>Paper cards still work: write the card code down and carry on.</p>
<button onclick="location.reload()" style="font:inherit;font-weight:800;padding:12px 20px;border:3px solid #000;border-radius:12px;background:#fff">Try again</button>
</body>`;

async function networkFirst(request: Request): Promise<Response> {
	const cache = await caches.open(PAGES);
	try {
		const response = await fetch(request);
		if (response.ok && response.type === 'basic') void cache.put(request, response.clone());
		return response;
	} catch {
		const cached = (await cache.match(request)) ?? (await cache.match('/'));
		return (
			cached ?? new Response(OFFLINE_PAGE, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } })
		);
	}
}

self.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;
	if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.pdf') || url.pathname.endsWith('.csv')) return;

	if (PRECACHE.includes(url.pathname)) {
		event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request)));
		return;
	}
	if (request.mode === 'navigate' || url.pathname.endsWith('/__data.json')) {
		event.respondWith(networkFirst(request));
	}
});
