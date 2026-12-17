import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

function git(cmd: string, fallback: string): string {
	try {
		return (
			execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] })
				.toString()
				.trim() || fallback
		);
	} catch {
		return fallback;
	}
}

const build = {
	version: pkg.version as string,
	number: process.env.PADCALL_BUILD_NUMBER ?? 'dev',
	commit: (process.env.GITHUB_SHA ?? git('git rev-parse HEAD', 'unknown')).slice(0, 7),
	date: new Date().toISOString()
};

export default defineConfig({
	plugins: [
		sveltekit({
			adapter: adapter({ precompress: true }),
			version: { name: `${build.version}+${build.number}.${build.commit}` }
		})
	],
	define: {
		__PADCALL_BUILD__: JSON.stringify(build)
	},
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
