/**
 * Regenerates the README screenshots from a seeded demo launch:
 *   npm run build && npm run screenshots
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'scripts/screenshots',
	workers: 1,
	reporter: 'list',
	timeout: 180_000,
	use: {
		baseURL: 'http://localhost:4176',
		viewport: { width: 1280, height: 820 },
		deviceScaleFactor: 2,
		launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined }
	},
	webServer: {
		command: 'node scripts/e2e-server.mjs',
		url: 'http://localhost:4176/api/health',
		env: { PORT: '4176', PADCALL_DB: 'test-results/demo.db', PADCALL_DISABLE_SCHEDULER: '1' },
		reuseExistingServer: false
	}
});
