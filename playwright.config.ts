import { defineConfig, devices } from '@playwright/test';

const PORT = 4174;
const MAKER_PORT = 4175;
const CI = Boolean(process.env.CI);

export default defineConfig({
	testDir: 'tests/e2e',
	// One launch day, in order, against one database.
	fullyParallel: false,
	workers: 1,
	retries: CI ? 1 : 0,
	forbidOnly: CI,
	reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'off',
		launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined }
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }],
	webServer: [
		{
			command: 'node scripts/e2e-server.mjs',
			url: `http://localhost:${PORT}/api/health`,
			env: { PORT: String(PORT), PADCALL_DB: 'test-results/e2e.db', PADCALL_DISABLE_SCHEDULER: '1' },
			reuseExistingServer: false,
			timeout: 30_000
		},
		{
			command: `npx vite preview --config vite.cardmaker.config.ts --port ${MAKER_PORT} --strictPort`,
			url: `http://localhost:${MAKER_PORT}`,
			reuseExistingServer: !CI,
			timeout: 30_000
		}
	]
});

export { MAKER_PORT, PORT };
