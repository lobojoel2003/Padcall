/**
 * Build the at-home card maker as a static site (published to GitHub Pages).
 * It shares the card form, safety checks and PDF layout with the field app.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

function commit(): string {
	try {
		return (process.env.GITHUB_SHA ?? execSync('git rev-parse HEAD').toString()).trim().slice(0, 7);
	} catch {
		return 'unknown';
	}
}

export default defineConfig({
	root: 'cardmaker',
	base: './',
	plugins: [svelte()],
	define: {
		__PADCALL_BUILD__: JSON.stringify({
			version: pkg.version,
			number: process.env.PADCALL_BUILD_NUMBER ?? 'dev',
			commit: commit(),
			date: new Date().toISOString()
		})
	},
	build: {
		outDir: '../dist/cardmaker',
		emptyOutDir: true,
		target: 'es2022'
	}
});
