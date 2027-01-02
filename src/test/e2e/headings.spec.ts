import {expect} from '@playwright/test';
import {test} from './vscode';

// innerText only includes what is visible, so leaves out hidden markdown syntax
const visible = {useInnerText: true, timeout: 20_000};

test('moving the cursor onto a heading reveals its markdown syntax', async ({openMarkdown}) => {
	const editor = await openMarkdown('Some text\n\n# My heading\n');
	const heading = editor.line('My heading');

	await expect(heading).toHaveText('My heading', visible);

	await heading.click();

	await expect(heading).toHaveText('# My heading', visible);
});
