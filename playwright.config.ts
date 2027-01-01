import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
	testDir: 'tests',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
	use: {
		...devices['iPhone 15'],
		locale: 'de-DE',
		actionTimeout: 5_000,
		trace: 'retain-on-failure'
	}
});
