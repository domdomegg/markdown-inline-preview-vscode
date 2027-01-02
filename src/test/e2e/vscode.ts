import {spawn} from 'child_process';
import {once} from 'events';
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

/** VS Code needs a display to open in, which Linux CI machines don't have. This starts a virtual one. */
const startVirtualDisplay = async () => {
	// -displayfd makes Xvfb pick a free display, and print its number once ready
	const xvfb = spawn('Xvfb', ['-displayfd', '1', '-screen', '0', '1280x1024x24'], {stdio: ['ignore', 'pipe', 'ignore']});
	const [displayNumber] = await once(xvfb.stdout, 'data') as [Buffer];
	process.env.DISPLAY = `:${displayNumber.toString().trim()}`;

	return () => {
		xvfb.kill();
		delete process.env.DISPLAY;
	};
};

export const test = base.extend<Fixtures>({
	// eslint-disable-next-line no-empty-pattern
	async openMarkdown({}, provide, testInfo) {
		testInfo.skip(!process.env.CI, 'End-to-end tests open VS Code windows, so only run by default in CI. Set CI=true to run them locally.');

		const needsDisplay = process.platform === 'linux' && !process.env.DISPLAY;
		const stopVirtualDisplay = needsDisplay ? await startVirtualDisplay() : undefined;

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
				],
			});
			closeCallbacks.push(async () => app.close());

			const window = await app.firstWindow();
			return {line: (text) => window.locator('.view-line', {hasText: text})};
		});

		await Promise.all(closeCallbacks.map(async (close) => close()));
		stopVirtualDisplay?.();
		await fs.rm(tempDir, {recursive: true, force: true});
	},
});
