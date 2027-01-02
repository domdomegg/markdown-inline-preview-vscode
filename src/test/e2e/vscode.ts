import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import {test as base, _electron, type Locator} from '@playwright/test';
import {downloadAndUnzipVSCode} from '@vscode/test-electron';

type Editor = {
	/** The line in the editor containing the given text */
	line: (text: string) => Locator;
};

type Fixtures = {
	/** Opens a markdown file in a real VS Code window, with this extension loaded */
	openMarkdown: (content: string) => Promise<Editor>;
};

export const test = base.extend<Fixtures>({
	// eslint-disable-next-line no-empty-pattern
	async openMarkdown({}, provide, testInfo) {
		testInfo.skip(!process.env.CI, 'End-to-end tests open VS Code windows, so only run by default in CI. Set CI=true to run them locally.');

		const executablePath = await downloadAndUnzipVSCode();
		// Kept short, as VS Code creates a socket in here and socket paths have a length limit
		const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'mip-'));
		const closeCallbacks: (() => Promise<void>)[] = [];

		await provide(async (content) => {
			const file = path.join(tempDir, 'example.md');
			await fs.writeFile(file, content);

			const app = await _electron.launch({
				executablePath,
				args: [
					file,
					`--extensionDevelopmentPath=${path.resolve(__dirname, '../../..')}`,
					`--user-data-dir=${path.join(tempDir, 'user')}`,
					`--extensions-dir=${path.join(tempDir, 'extensions')}`,
					'--disable-workspace-trust',
					'--skip-welcome',
					'--skip-release-notes',
					'--no-sandbox',
					// Lets this run on Linux without a display, e.g. in CI. Has no effect on other platforms
					'--ozone-platform=headless',
				],
			});
			closeCallbacks.push(async () => app.close());

			const window = await app.firstWindow();
			return {line: (text) => window.locator('.view-line', {hasText: text})};
		});

		await Promise.all(closeCallbacks.map(async (close) => close()));
		await fs.rm(tempDir, {recursive: true, force: true});
	},
});
