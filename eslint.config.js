// ESLint flat config: TypeScript, Svelte and the project's own rules.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';

export default ts.config(
	{
		ignores: ['build/', '.svelte-kit/', 'node_modules/', 'static/']
	},
	js.configs.recommended,
	...ts.configs.strict,
	...svelte.configs.recommended,
	prettier,
	...svelte.configs.prettier,
	{
		languageOptions: {
			globals: { ...globals.browser, ...globals.node }
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts'],
		languageOptions: {
			parserOptions: {
				parser: ts.parser,
				extraFileExtensions: ['.svelte']
			}
		}
	},
	{
		files: ['**/*.ts', '**/*.svelte', '**/*.svelte.ts'],
		rules: {
			// Types everywhere, never `any` (see CLAUDE.md).
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/explicit-function-return-type': [
				'error',
				{ allowExpressions: false, allowTypedFunctionExpressions: false }
			],
			'@typescript-eslint/explicit-module-boundary-types': 'error',
			'@typescript-eslint/consistent-type-imports': 'error',

			// Short imports: use the #lib alias instead of climbing up with ../
			// Imports from the same folder (./file) stay relative, they are already the shortest.
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							group: ['../*', '../../*', '../../../*'],
							message: 'Use the short #lib/... import (e.g. #lib/types.ts) instead of a ../ path.'
						}
					]
				}
			]
		}
	}
);
