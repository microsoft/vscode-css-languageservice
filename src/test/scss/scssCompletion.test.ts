/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

import { suite, test } from 'node:test';
import * as path from 'path';
import { fileURLToPath } from 'node:url';

import { Position, InsertTextFormat, CompletionItemKind, LanguageSettings } from '../../cssLanguageService.js';
import { testCompletionFor as testCSSCompletionFor, ExpectedCompetions } from '../testUtil/completion.js';
import { newRange } from '../testUtil/navigation.js';
import { URI } from 'vscode-uri';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function testCompletionFor(
	value: string,
	expected: ExpectedCompetions,
	settings: LanguageSettings | undefined = undefined,
	testUri: string = 'test://test/test.scss',
	workspaceFolderUri: string = 'test://test'
) {
	return testCSSCompletionFor(value, expected, settings, testUri, workspaceFolderUri);
};

suite('SCSS - Completions', () => {
	test('variables in incomplete return statements', async () => {
		for (const suffix of ['', '; }']) {
			await testCompletionFor(`@function foo($x, $y) { @return $|${suffix}`, {
				items: [
					{ label: '$x', resultText: `@function foo($x, $y) { @return $x${suffix}` },
					{ label: '$y' }
				]
			});
			await testCompletionFor(`@function foo($x, $y) { @return $x + $|${suffix}`, {
				items: [
					{ label: '$y', resultText: `@function foo($x, $y) { @return $x + $y${suffix}` }
				]
			});
		}
	});

	test('variables in return expressions', async () => {
		await testCompletionFor('@function foo($x, $y) { @return $x|; }', {
			items: [
				{ label: '$x' },
				{ label: '$y', resultText: '@function foo($x, $y) { @return $y; }' }
			]
		});
	});

	test('return variables respect function scope', async () => {
		await testCompletionFor('$global: 1; @function other($hidden) { @return $hidden; } @function foo($x) { $local: 2; @return $|; }', {
			items: [
				{ label: '$global' },
				{ label: '$x' },
				{ label: '$local' },
				{ label: '$hidden', notAvailable: true }
			]
		});
		await testCompletionFor('$x: 0; @function foo($x: 1) { @return $|; }', {
			items: [{ label: '$x', documentation: '1' }]
		});
	});

	test('color function variables have the Color kind', async () => {
		await testCompletionFor('$hex: #f00; $rgb: rgb(255,0,0); $rgba: rgba(255, 0, 0, 0.5); $hsl: hsl(0, 100%, 50%); $shadow: 0 0 1px rgb(0,0,0); $computed: rgb($r, 0, 0); body { color: $|', {
			items: [
				{ label: '$hex', kind: CompletionItemKind.Color },
				{ label: '$rgb', kind: CompletionItemKind.Color },
				{ label: '$rgba', kind: CompletionItemKind.Color },
				{ label: '$hsl', kind: CompletionItemKind.Color },
				{ label: '$shadow', kind: CompletionItemKind.Variable },
				{ label: '$computed', kind: CompletionItemKind.Variable },
			]
		});
	});

	test('stylesheet', async () => {
		await testCompletionFor('$i: 0; body { width: |', {
			items: [
				{ label: '$i', documentation: '0' }
			]
		});
		await testCompletionFor('lib.$a: 0; $b: 1; body { width: $|', {
			items: [
				{ label: '$b', documentation: '1' },
				{ label: '', notAvailable: true }
			]
		});
		await testCompletionFor('@for $i from 1 through 3 { .item-#{|} { width: 2em * $i; } }', {
			items: [
				{ label: '$i' }
			]
		});
		await testCompletionFor('@for $i from 1 through 3 { .item-#{|$i} { width: 2em * $i; } }', {
			items: [
				{ label: '$i' }
			]
		});
		await testCompletionFor('.foo { background-color: d|', {
			items: [
				{ label: 'darken', resultText: '.foo { background-color: darken(\\$color: ${1:#000000}, \\$amount: ${2:0})' },
				{ label: 'desaturate' }
			]
		});
		await testCompletionFor('@function foo($x, $y) { @return $x + $y; } .foo { background-color: f|', {
			items: [
				{ label: 'foo', resultText: '@function foo($x, $y) { @return $x + $y; } .foo { background-color: foo(${1:$x}, ${2:$y})' }
			]
		});
		await testCompletionFor('@mixin mixin($a: 1, $b) { content: $|}', {
			items: [
				{ label: '$a', documentation: '1', detail: 'argument from \'mixin\'' },
				{ label: '$b', documentation: null, detail: 'argument from \'mixin\'' }
			]
		});
		await testCompletionFor('@mixin mixin($a: 1, $b) { content: $a + $b; } @include m|', {
			items: [
				{ label: 'mixin', resultText: '@mixin mixin($a: 1, $b) { content: $a + $b; } @include mixin(${1:$a}, ${2:$b})' }
			]
		});
		await testCompletionFor('di| span { } ', {
			items: [
				{ label: 'div' },
				{ label: 'display', notAvailable: true }
			]
		});
		await testCompletionFor('span { di|} ', {
			items: [
				{ notAvailable: true, label: 'div' },
				{ label: 'display' }
			]
		});
		await testCompletionFor('.foo { .|', {
			items: [
				{ label: '.foo' }
			]
		});
		// issue #250
		await testCompletionFor('.foo { display: block;|', {
			count: 0
		});
		// issue microsoft/vscode#17726
		await testCompletionFor('.foo { &:|', {
			items: [
				{ label: ':last-of-type', resultText: '.foo { &:last-of-type' }
			]
		});
		await testCompletionFor('.foo { &:l|', {
			items: [
				{ label: ':last-of-type', resultText: '.foo { &:last-of-type' }
			]
		});
		// issue microsoft/vscode#109185
		await testCompletionFor('.test { &::|  }', {
			items: [
				{ label: ':hover', resultText: '.test { &:hover  }' },
				{ label: '::after', resultText: '.test { &::after  }' }
			]
		});
		// issue microsoft/vscode#33911
		await testCompletionFor('@include media(\'ddd\') { dis| &:not(:first-child) {', {
			items: [
				{ label: 'display' }
			]
		});
		// issue 43876
		await testCompletionFor('.foo { } @mixin bar { @extend | }', {
			items: [
				{ label: '.foo' }
			]
		});
		await testCompletionFor('.foo { } @mixin bar { @extend fo| }', {
			items: [
				{ label: '.foo' }
			]
		});
		// issue 76572
		await testCompletionFor('.foo { mask: no|', {
			items: [
				{ label: 'round' }
			]
		});
		// issue 76507
		await testCompletionFor('.foo { .foobar { .foobar2 {  outline-color: blue; cool  }| } .fokzlb {} .baaaa { counter - reset: unset;}', {
			items: [
				{ label: 'display' }
			]
		});
		await testCompletionFor('div { &:hover { } | }', {
			items: [
				{ label: 'display' }
			]
		});
	});

	test('suggestParticipants', async () => {
		await testCompletionFor(`html { @include | }`, {
			participant: {
				onMixinReference: [{ mixinName: '', range: newRange(16, 16) }]
			}
		});

		await testCompletionFor(`html { @include m| }`, {
			participant: {
				onMixinReference: [{ mixinName: 'm', range: newRange(16, 17) }]
			}
		});

		await testCompletionFor(`html { @include mixin(|) }`, {
			participant: {
				onMixinReference: [{ mixinName: '', range: newRange(22, 22) }]
			}
		});
	});

	test('at rules', async () => {
		const allAtProposals = {
			items: [
				{ label: '@extend' },
				{ label: '@at-root' },
				{ label: '@debug' },
				{ label: '@warn' },
				{ label: '@error' },
				{ label: '@if' },
				{ label: '@for' },
				{ label: '@each' },
				{ label: '@while' },
				{ label: '@mixin' },
				{ label: '@include' },
				{ label: '@function' }
			]
		};

		await testCompletionFor('@|', {
			items: [
				{ label: '@extend' },
				{ label: '@at-root' },
				{ label: '@debug' },
				{ label: '@warn' },
				{ label: '@error' },
				{ label: '@if', insertTextFormat: InsertTextFormat.Snippet },
				{ label: '@for', insertTextFormat: InsertTextFormat.Snippet },
				{ label: '@each', insertTextFormat: InsertTextFormat.Snippet },
				{ label: '@while', insertTextFormat: InsertTextFormat.Snippet },
				{ label: '@mixin', insertTextFormat: InsertTextFormat.Snippet },
				{ label: '@include' },
				{ label: '@function' }
			]
		});

		await testCompletionFor('.foo { | }', allAtProposals);

		await testCompletionFor(`@for $i from 1 through 3 { .item-#{$i} { width: 2em * $i; } } @|`, allAtProposals);

		await testCompletionFor('.foo { @if $a = 5 { } @| }', allAtProposals);
		await testCompletionFor('.foo { @debug 10em + 22em; @| }', allAtProposals);
		await testCompletionFor('.foo { @if $a = 5 { } @f| }', {
			items: [
				{ label: '@for' }
			]
		});
	});

	suite('Modules', async () => {
		test('module-loading at-rules', async () => {
			await testCompletionFor('@|', {
				items: [
					{ label: '@use', documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/at-rules/use)' },
					{ label: '@forward', documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/at-rules/forward)' },
				],
			});

			// Limit to top-level scope.
			await testCompletionFor('.foo { @| }', {
				items: [
					{ label: '@use', notAvailable: true },
					{ label: '@forward', notAvailable: true },
				],
			});

			const builtIns = {
				items: [
					{ label: 'sass:math', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/math)' },
					{ label: 'sass:string', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/string)' },
					{ label: 'sass:color', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/color)' },
					{ label: 'sass:list', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/list)' },
					{ label: 'sass:map', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/map)' },
					{ label: 'sass:selector', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/selector)' },
					{ label: 'sass:meta', kind: CompletionItemKind.Module, documentationIncludes: '[Sass documentation](https://sass-lang.com/documentation/modules/meta)' },
				],
			};
			await testCompletionFor(`@use '|'`, builtIns);
			await testCompletionFor(`@forward '|'`, builtIns);

			await testCompletionFor(`@use 'sass:|'`, {
				items: [
					{ label: 'sass:math', resultText: `@use 'sass:math'` }
				],
			});

			await testCompletionFor(`@use '|'`, {
				items: [
					{ label: 'sass:math', resultText: `@use 'sass:math'` }
				],
			});

			await testCompletionFor(`@use '|`, {
				items: [
					{ label: 'sass:math', resultText: `@use 'sass:math'` }
				],
			});

			await testCompletionFor(`@use './|'`, {
				participant: {
					onImportPath: [{ pathValue: `'./'`, position: Position.create(0, 8), range: newRange(5, 9) }]
				}
			});

			await testCompletionFor(`@forward './|'`, {
				participant: {
					onImportPath: [{ pathValue: `'./'`, position: Position.create(0, 12), range: newRange(9, 13) }]
				}
			});
		});
	});

	test('Enum + color restrictions are sorted properly', async () => {
		await testCompletionFor('.foo { text-decoration: | }', {
			items: [
				// Enum come before everything
				{ label: 'dashed', sortText: ' ' },
				// Others come later
				{ label: 'aqua', sortText: undefined },
				{ label: 'inherit', sortText: undefined }
			]
		});
	});

	const testFixturesPath = path.join(__dirname, '../../../../test');

	/**
	 * For SCSS, `@import 'foo';` can be used for importing partial file `_foo.scss`
	 */
	test('SCSS @import Path completion', async function () {
		const testCSSUri = URI.file(path.resolve(testFixturesPath, 'pathCompletionFixtures/about/about.css')).toString(true);
		const workspaceFolderUri = URI.file(path.resolve(testFixturesPath)).toString(true);

		/**
		 * We are in a CSS file, so no special treatment for SCSS partial files
		*/
		await testCSSCompletionFor(`@import '../scss/|'`, {
			items: [
				{ label: 'main.scss', resultText: `@import '../scss/main.scss'` },
				{ label: '_foo.scss', resultText: `@import '../scss/_foo.scss'` }
			]
		}, undefined, testCSSUri, workspaceFolderUri);

		const testSCSSUri = URI.file(path.resolve(testFixturesPath, 'pathCompletionFixtures/scss/main.scss')).toString(true);
		await testCompletionFor(`@import './|'`, {
			items: [
				{ label: '_foo.scss', resultText: `@import './foo'` }
			]
		}, undefined, testSCSSUri, workspaceFolderUri);
	});

	test('no completions in comments', async () => {
		await testCompletionFor('// foo:|', { count: 0 });
		await testCompletionFor('.foo { // colo|\n}', { count: 0 });
		await testCompletionFor('.foo { /* colo| */ }', { count: 0 });
		// an unterminated `url(` must not leave the scanner in URL mode for the rest of the document
		await testCompletionFor('.foo { background: url(\n}\n// colo|', { count: 0 });
		await testCompletionFor('@mixin foo { // $var|\n}', { count: 0 });
	});

	test('completions next to comments', async () => {
		await testCompletionFor('// foo\n.foo { colo| }', { items: [{ label: 'color' }] });
		// `//` inside an unquoted URL does not start a comment
		await testCompletionFor('.foo { background: url(http://server/a.png); colo| }', { items: [{ label: 'color' }] });
		// the same holds with the cursor inside the URL, where the scan has to start before `url(`
		await testCompletionFor('.a { background: url(http://ex.com/a|) }', {
			participant: {
				onURILiteralValue: [{ uriValue: 'http://ex.com/a', position: Position.create(0, 36), range: newRange(21, 36) }]
			}
		});
		await testCompletionFor('.foo { background: url(//server/a.png); colo| }', { items: [{ label: 'color' }] });
		// nor does it inside a string
		await testCompletionFor('.foo { content: "http://server"; colo| }', { items: [{ label: 'color' }] });
	});

});
