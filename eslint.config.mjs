import domdomegg from 'eslint-config-domdomegg';

export default [
	// VS Code download used by the end-to-end tests
	{ignores: ['.vscode-test/**']},
	...domdomegg,
	{
		rules: {
			'no-cond-assign': 'off',
			'no-continue': 'off',
			'new-cap': 'off',
		},
	},
];
