import { fail } from '@sveltejs/kit';
import { sanitizeCard, validateCard } from '#lib/card.ts';
import type { CardInput } from '#lib/types.ts';
import { RepoError } from './repo';

/** Read the JSON card the form component posts. */
export function readCard(form: FormData): { card: CardInput; errors: ReturnType<typeof validateCard> } {
	let raw: unknown;
	try {
		raw = JSON.parse(String(form.get('card') ?? 'null'));
	} catch {
		raw = null;
	}
	const card = sanitizeCard(raw);
	return { card, errors: validateCard(card) };
}

/** Turn repository errors into form failures; rethrow anything else. */
export function failFrom(e: unknown, extra: Record<string, unknown> = {}) {
	if (e instanceof RepoError) return fail(e.status, { message: e.message, ...extra });
	throw e;
}

export function text(form: FormData, key: string, max = 200): string {
	return String(form.get(key) ?? '')
		.trim()
		.slice(0, max);
}
