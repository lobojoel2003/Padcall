import { invalidateAll } from '$app/navigation';

/**
 * Follow server changes over Server-Sent Events and refresh page data.
 * Reconnects on its own (EventSource does), and falls back to polling
 * while the connection is down so a weak field network still updates.
 */
export function followLive(opts: { pollMs?: number } = {}): () => void {
	const pollMs = opts.pollMs ?? 15_000;
	let source: EventSource | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;
	let poll: ReturnType<typeof setInterval> | null = null;
	let closed = false;

	const refresh = () => {
		if (timer) return;
		timer = setTimeout(() => {
			timer = null;
			void invalidateAll();
		}, 120);
	};

	const startPolling = () => {
		poll ??= setInterval(() => void invalidateAll(), pollMs);
	};
	const stopPolling = () => {
		if (poll) clearInterval(poll);
		poll = null;
	};

	const connect = () => {
		if (closed) return;
		source = new EventSource('/api/events');
		source.addEventListener('change', refresh);
		source.addEventListener('open', () => {
			stopPolling();
			live.connected = true;
			refresh();
		});
		source.addEventListener('error', () => {
			live.connected = false;
			startPolling();
		});
	};

	const onVisible = () => {
		if (document.visibilityState === 'visible') refresh();
	};

	connect();
	document.addEventListener('visibilitychange', onVisible);

	return () => {
		closed = true;
		source?.close();
		stopPolling();
		if (timer) clearTimeout(timer);
		document.removeEventListener('visibilitychange', onVisible);
	};
}

export const live = $state({ connected: false });
