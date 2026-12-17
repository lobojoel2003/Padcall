// See https://svelte.dev/docs/kit/types#app.d.ts
import type { BuildInfo } from '#lib/build.ts';

declare global {
	const __PADCALL_BUILD__: BuildInfo;

	namespace App {
		interface Locals {
			/** Signed in as a range officer, or no officer PIN is set. */
			officer: boolean;
			/** Whether the club has set an officer PIN. */
			pinSet: boolean;
		}
		interface Error {
			message: string;
		}
	}
}

export {};
