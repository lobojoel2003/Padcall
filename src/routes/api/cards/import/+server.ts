import { json } from '@sveltejs/kit';
import { decodePayload } from '#lib/cardcode.ts';
import { sanitizeCard } from '#lib/card.ts';
import { publish } from '#lib/server/events.ts';
import { RepoError, getCard, importCard } from '#lib/server/repo.ts';

/**
 * Import a scanned card. Accepts `{ text }` holding a QR URL, a payload or a
 * typed card code, and answers with where the scanner should go next.
 */
export const POST = async ({ request, locals }) => {
	let text = '';
	try {
		const body = await request.json();
		text = typeof body?.text === 'string' ? body.text.slice(0, 4000) : '';
	} catch {
		/* handled below */
	}
	const decoded = decodePayload(text);
	if (!decoded) return json({ message: 'That is not a Padcall card code.' }, { status: 400 });

	const inspect = (id: string) => (locals.officer ? `/rso/${id}` : `/cards/${id}`);

	if (decoded.kind === 'blank') {
		const existing = getCard(decoded.id);
		if (existing) return json({ id: existing.id, kind: 'existing', next: inspect(existing.id) });
		return json({ id: decoded.id, kind: 'blank', next: `/cards/new?id=${decoded.id}` });
	}

	try {
		const result = importCard(decoded.id, sanitizeCard(decoded.card));
		if (result.kind !== 'existing') publish('card', result.card.id);
		return json({ id: result.card.id, kind: result.kind, next: inspect(result.card.id) });
	} catch (e) {
		if (e instanceof RepoError) return json({ message: e.message }, { status: e.status });
		throw e;
	}
};
