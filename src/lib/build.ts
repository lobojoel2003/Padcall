export interface BuildInfo {
	version: string;
	number: string;
	commit: string;
	date: string;
}

/** Version and build stamp, injected at build time (see vite.config.ts). */
export const BUILD: BuildInfo =
	typeof __PADCALL_BUILD__ !== 'undefined'
		? __PADCALL_BUILD__
		: { version: '0.0.0', number: 'dev', commit: 'unknown', date: '' };

export function buildLabel(b: BuildInfo = BUILD): string {
	return b.number === 'dev' ? `v${b.version} (dev ${b.commit})` : `v${b.version} build ${b.number} (${b.commit})`;
}
