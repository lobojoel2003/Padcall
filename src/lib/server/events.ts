/**
 * Live updates for every screen at the field. Each change to cards, pads or
 * the range sends a small event; browsers then reload the data they show.
 */
export type ChangeKind = 'card' | 'board' | 'range' | 'settings' | 'launch';

export interface ChangeEvent {
	kind: ChangeKind;
	cardId?: string;
	at: string;
	seq: number;
}

type Listener = (event: ChangeEvent) => void;

const listeners = new Set<Listener>();
let seq = 0;

export function subscribe(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function publish(kind: ChangeKind, cardId?: string): void {
	const event: ChangeEvent = { kind, cardId, at: new Date().toISOString(), seq: ++seq };
	for (const listener of listeners) {
		try {
			listener(event);
		} catch {
			listeners.delete(listener);
		}
	}
}

export function listenerCount(): number {
	return listeners.size;
}
