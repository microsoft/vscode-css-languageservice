/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

import * as nodes from '../../parser/cssNodes.js';
import { assertSymbolsInScope, assertScopesAndSymbols, assertHighlights, assertColorSymbols, assertLinks, newRange, getTestResource, assertDocumentSymbols } from '../testUtil/navigation.js';
import { getSCSSLanguageService, DocumentLink, TextDocument, SymbolKind, LanguageSettings } from '../../cssLanguageService.js';
import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'path';
import { fileURLToPath } from 'node:url';
import { URI } from 'vscode-uri';
import { getFsProvider } from '../testUtil/fsProvider.js';
import { getDocumentContext } from '../testUtil/documentContext.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getSCSSLS() {
	return getSCSSLanguageService({ fileSystemProvider: getFsProvider() });
}

function aliasSettings(): LanguageSettings {
	return {
		"importAliases": {
				"@SassStylesheet": "/src/assets/styles.scss",
				"@NoUnderscoreDir/": "/noUnderscore/",
				"@UnderscoreDir/": "/underscore/",
				"@BothDir/": "/both/",
			}
	};
}

async function assertDynamicLinks(docUri: string, input: string, expected: DocumentLink[], settings?: LanguageSettings) {
	const ls = getSCSSLS();
	if (settings) {
		ls.configure(settings);
	}
	const document = TextDocument.create(docUri, 'scss', 0, input);

	const stylesheet = ls.parseStylesheet(document);

	const links = await ls.findDocumentLinks2(document, stylesheet, getDocumentContext(document.uri));
	assert.deepEqual(links, expected);
}

async function assertNoDynamicLinks(docUri: string, input: string, extecedTarget: string | undefined) {
	const ls = getSCSSLS();
	const document = TextDocument.create(docUri, 'scss', 0, input);

	const stylesheet = ls.parseStylesheet(document);

	const links = await ls.findDocumentLinks2(document, stylesheet, getDocumentContext(document.uri));
	if (extecedTarget) {
		assert.deepEqual(links.length, 1, `${docUri.toString()} should only return itself`);
		assert.deepEqual(links[0].target, extecedTarget, `${docUri.toString()} should only return itself`);
	} else {
		assert.deepEqual(links.length, 0, `${docUri.toString()} hould have no link`);
	}

}

suite('SCSS - Navigation', () => {

	suite('Scopes and Symbols', () => {

		test('symbols in scopes', () => {
			const ls = getSCSSLS();
			assertSymbolsInScope(ls, '$var: iable;', 0, { name: '$var', type: nodes.ReferenceType.Variable });
			assertSymbolsInScope(ls, '$var: iable;', 11, { name: '$var', type: nodes.ReferenceType.Variable });
			assertSymbolsInScope(ls, '$var: iable; .class { $color: blue; }', 11, { name: '$var', type: nodes.ReferenceType.Variable }, { name: '.class', type: nodes.ReferenceType.Rule });
			assertSymbolsInScope(ls, '$var: iable; .class { $color: blue; }', 22, { name: '$color', type: nodes.ReferenceType.Variable });
			assertSymbolsInScope(ls, '$var: iable; .class { $color: blue; }', 36, { name: '$color', type: nodes.ReferenceType.Variable });

			assertSymbolsInScope(ls, '@namespace "x"; @mixin mix() {}', 0, { name: 'mix', type: nodes.ReferenceType.Mixin });
			assertSymbolsInScope(ls, '@mixin mix { @mixin nested() {} }', 12, { name: 'nested', type: nodes.ReferenceType.Mixin });
			assertSymbolsInScope(ls, '@mixin mix () { @mixin nested() {} }', 13);
		});

		test('scopes and symbols', () => {
			const ls = getSCSSLS();
			assertScopesAndSymbols(ls, '$var1: 1; $var2: 2; .foo { $var3: 3; }', '$var1,$var2,.foo,[$var3]');
			assertScopesAndSymbols(ls, '@mixin mixin1 { $var0: 1} @mixin mixin2($var1) { $var3: 3 }', 'mixin1,mixin2,[$var0],[$var1,$var3]');
			assertScopesAndSymbols(ls, 'a b { $var0: 1; c { d { } } }', '[$var0,c,[d,[]]]');
			assertScopesAndSymbols(ls, '@function a($p1: 1, $p2: 2) { $v1: 3; @return $v1; }', 'a,[$p1,$p2,$v1]');
			assertScopesAndSymbols(ls, '$var1: 3; @if $var1 == 2 { $var2: 1; } @else { $var2: 2; $var3: 2;} ', '$var1,[$var2],[$var2,$var3]');
			assertScopesAndSymbols(ls, '@if $var1 == 2 { $var2: 1; } @else if $var1 == 2 { $var3: 2; } @else { $var3: 2; } ', '[$var2],[$var3],[$var3]');
			assertScopesAndSymbols(ls, '$var1: 3; @while $var1 < 2 { #rule { a: b; } }', '$var1,[#rule,[]]');
			assertScopesAndSymbols(ls, '$i:0; @each $name in f1, f2, f3  { $i:$i+1; }', '$i,[$name,$i]');
			assertScopesAndSymbols(ls, '$i:0; @for $x from $i to 5  { }', '$i,[$x]');
			assertScopesAndSymbols(ls, '@each $i, $j, $k in f1, f2, f3  { }', '[$i,$j,$k]');
		});
	});

	suite('Highlight', () => {

		test('mark highlights', () => {
			const ls = getSCSSLS();

			assertHighlights(ls, '$var1: 1; $var2: /**/$var1;', '$var1', 2, 1);
			assertHighlights(ls, '$var1: 1; ls { $var2: /**/$var1; }', '/**/', 2, 1, '$var1');
			assertHighlights(ls, 'r1 { $var1: 1; p1: $var1;} r2,r3 { $var1: 1; p1: /**/$var1 + $var1;}', '/**/', 3, 1, '$var1');
			assertHighlights(ls, '.r1 { r1: 1em; } r2 { r1: 2em; @extend /**/.r1;}', '/**/', 2, 1, '.r1');
			assertHighlights(ls, '/**/%r1 { r1: 1em; } r2 { r1: 2em; @extend %r1;}', '/**/', 2, 1, '%r1');
			assertHighlights(ls, '@mixin r1 { r1: $p1; } r2 { r2: 2em; @include /**/r1; }', '/**/', 2, 1, 'r1');
			assertHighlights(ls, '@mixin r1($p1) { r1: $p1; } r2 { r2: 2em; @include /**/r1(2px); }', '/**/', 2, 1, 'r1');
			assertHighlights(ls, '$p1: 1; @mixin r1($p1: $p1) { r1: $p1; } r2 { r2: 2em; @include /**/r1; }', '/**/', 2, 1, 'r1');
			assertHighlights(ls, '/**/$p1: 1; @mixin r1($p1: $p1) { r1: $p1; }', '/**/', 2, 1, '$p1');
			assertHighlights(ls, '$p1 : 1; @mixin r1($p1) { r1: /**/$p1; }', '/**/', 2, 1, '$p1');
			assertHighlights(ls, '/**/$p1 : 1; @mixin r1($p1) { r1: $p1; }', '/**/', 1, 1, '$p1');
			assertHighlights(ls, '$p1 : 1; @mixin r1(/**/$p1) { r1: $p1; }', '/**/', 2, 1, '$p1');
			assertHighlights(ls, '$p1 : 1; @function r1($p1, $p2: /**/$p1) { @return $p1 + $p1 + $p2; }', '/**/', 2, 1, '$p1');
			assertHighlights(ls, '$p1 : 1; @function r1($p1, /**/$p2: $p1) { @return $p1 + $p2 + $p2; }', '/**/', 3, 1, '$p2');
			assertHighlights(ls, '@function r1($p1, $p2) { @return $p1 + $p2; } @function r2() { @return /**/r1(1, 2); }', '/**/', 2, 1, 'r1');
			assertHighlights(ls, '@function /**/r1($p1, $p2) { @return $p1 + $p2; } @function r2() { @return r1(1, 2); } ls { x: r2(); }', '/**/', 2, 1, 'r1');
			assertHighlights(ls, '@function r1($p1, $p2) { @return $p1 + $p2; } @function r2() { @return r1(/**/$p1 : 1, $p2 : 2); } ls { x: r2(); }', '/**/', 3, 1, '$p1');

			assertHighlights(ls, '@mixin /*here*/foo { display: inline } foo { @include foo; }', '/*here*/', 2, 1, 'foo');
			assertHighlights(ls, '@mixin foo { display: inline } foo { @include /*here*/foo; }', '/*here*/', 2, 1, 'foo');
			assertHighlights(ls, '@mixin foo { display: inline } /*here*/foo { @include foo; }', '/*here*/', 1, 1, 'foo');
			assertHighlights(ls, '@function /*here*/foo($i) { @return $i*$i; } #foo { width: foo(2); }', '/*here*/', 2, 1, 'foo');
			assertHighlights(ls, '@function foo($i) { @return $i*$i; } #foo { width: /*here*/foo(2); }', '/*here*/', 2, 1, 'foo');

			assertHighlights(ls, '.text { @include mixins.responsive using ($multiplier) { font-size: /*here*/$multiplier * 10px; } }', '/*here*/$', 2, 1, '$multiplier');
		});
	});

	suite('Links', () => {

		// For invalid links that have no corresponding file on disk, return no link
		test('Invalid SCSS partial file links', async () => {
			const fixtureRoot = path.resolve(__dirname, '../../../../src/test/scss/linkFixture/non-existent');
			const getDocumentUri = (relativePath: string) => {
				return URI.file(path.resolve(fixtureRoot, relativePath)).toString(true);
			};

			await assertNoDynamicLinks(getDocumentUri('./index.scss'), `@import 'foo'`, getDocumentUri('foo'));

			await assertNoDynamicLinks(getDocumentUri('./index.scss'), `@import './foo'`, getDocumentUri('foo'));

			await assertNoDynamicLinks(getDocumentUri('./index.scss'), `@import './_foo'`, getDocumentUri('_foo'));

			await assertNoDynamicLinks(getDocumentUri('./index.scss'), `@import './foo-baz'`, getDocumentUri('foo-baz'));
		});

		test('SCSS partial file dynamic links', async () => {
			const fixtureRoot = path.resolve(__dirname, '../../../../src/test/scss/linkFixture');
			const getDocumentUri = (relativePath: string) => {
				return URI.file(path.resolve(fixtureRoot, relativePath)).toString(true);
			};

			await assertDynamicLinks(getDocumentUri('./noUnderscore/index.scss'), `@import 'foo'`, [
				{ range: newRange(8, 13), target: getDocumentUri('./noUnderscore/foo.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./underscore/index.scss'), `@import 'foo'`, [
				{ range: newRange(8, 13), target: getDocumentUri('./underscore/_foo.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./underscore/index.scss'), `@import 'foo.scss'`, [
				{ range: newRange(8, 18), target: getDocumentUri('./underscore/_foo.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./both/index.scss'), `@import 'foo'`, [
				{ range: newRange(8, 13), target: getDocumentUri('./both/foo.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./both/index.scss'), `@import '_foo'`, [
				{ range: newRange(8, 14), target: getDocumentUri('./both/_foo.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./index/index.scss'), `@import 'foo'`, [
				{ range: newRange(8, 13), target: getDocumentUri('./index/foo/index.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./index/index.scss'), `@import 'bar'`, [
				{ range: newRange(8, 13), target: getDocumentUri('./index/bar/_index.scss') }
			]);
		});

		test('SCSS straight links', async () => {
			const ls = getSCSSLS();

			await assertLinks(ls, `@import 'foo.css'`, [
				{ range: newRange(8, 17), target: 'test://test/foo.css' }
			], 'scss');

			await assertLinks(ls, `@import 'foo.scss' print;`, [
				{ range: newRange(8, 18), target: 'test://test/foo.scss' }
			]);
			await assertLinks(ls, `@import 'http://foo.com/foo.css'`, [
				{ range: newRange(8, 32), target: 'http://foo.com/foo.css' }
			], 'scss');

			await assertLinks(ls, `@import url("foo.css") print;`, [
				{ range: newRange(12, 21), target: 'test://test/foo.css' }
			]);

		});

		test('SCSS aliased links', async function () {
			const fixtureRoot = path.resolve(__dirname, '../../../../src/test/scss/linkFixture');
			const getDocumentUri = (relativePath: string) => {
				return URI.file(path.resolve(fixtureRoot, relativePath)).toString(true);
			};

			const settings = aliasSettings();
			const ls = getSCSSLS();
			ls.configure(settings);

			await assertLinks(ls, '@import "@SassStylesheet"', [{ range: newRange(8, 25), target: "test://test/src/assets/styles.scss"}]);

			await assertDynamicLinks(getDocumentUri('./'), `@import '@NoUnderscoreDir/foo'`, [
				{ range: newRange(8, 30), target: getDocumentUri('./noUnderscore/foo.scss') }
			], settings);

			await assertDynamicLinks(getDocumentUri('./'), `@import '@UnderscoreDir/foo'`, [
				{ range: newRange(8, 28), target: getDocumentUri('./underscore/_foo.scss') }
			], settings);

			await assertDynamicLinks(getDocumentUri('./'), `@import '@BothDir/foo'`, [
				{ range: newRange(8, 22), target: getDocumentUri('./both/foo.scss') }
			], settings);

			await assertDynamicLinks(getDocumentUri('./'), `@import '@BothDir/_foo'`, [
				{ range: newRange(8, 23), target: getDocumentUri('./both/_foo.scss') }
			], settings);
		});

		test('SCSS module file links', async () => {
			const fixtureRoot = path.resolve(__dirname, '../../../../src/test/scss/linkFixture/module');
			const getDocumentUri = (relativePath: string) => {
				return URI.file(path.resolve(fixtureRoot, relativePath)).toString(true);
			};

			await assertDynamicLinks(getDocumentUri('./index.scss'), `@use './foo' as f`, [
				{ range: newRange(5, 12), target: getDocumentUri('./foo.scss') }
			]);

			await assertDynamicLinks(getDocumentUri('./index.scss'), `@forward './foo' hide $private`, [
				{ range: newRange(9, 16), target: getDocumentUri('./foo.scss') }
			]);

			await assertNoDynamicLinks(getDocumentUri('./index.scss'), `@use 'sass:math'`, undefined);
			await assertNoDynamicLinks(getDocumentUri('./index.scss'), `@use './non-existent'`, getDocumentUri('non-existent'));
		});

		test('SCSS empty path', async () => {
			const ls = getSCSSLS();

			/**
			 * https://github.com/microsoft/vscode/issues/79215
			 * No valid path — gradient-verlay.png is authority and path is ''
			 */
			await assertLinks(ls, `#navigation { background: #3d3d3d url(gantry-media://gradient-overlay.png); }`, [
				{ range: newRange(38, 73), target: 'gantry-media://gradient-overlay.png' }
			], 'scss');

		});

		test('SCSS node module resolving', async function () {
			let ls = getSCSSLS();
			let testUri = getTestResource('about.scss');
			let workspaceFolder = getTestResource('');

			await assertLinks(ls, 'html { background-image: url("~foo/hello.html")',
				[{ range: newRange(29, 46), target: getTestResource('node_modules/foo/hello.html') }], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, 'html { background-image: url("foo/hello.html")',
				[{ range: newRange(29, 45), target: getTestResource('node_modules/foo/hello.html') }], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use '@foo/bar/baz'`,
				[{ range: newRange(5, 19), target: getTestResource('node_modules/@foo/bar/_baz.scss') }], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use '@foo/bar'`,
				[{ range: newRange(5, 15), target: getTestResource('node_modules/@foo/bar/_index.scss') }], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, '@import "green/d"',
				[{ range: newRange(8, 17), target: getTestResource('green/d.scss') }], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, '@import "./green/d"',
				[{ range: newRange(8, 19), target: getTestResource('green/d.scss') }], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, '@import "green/e"',
				[{ range: newRange(8, 17), target: getTestResource('node_modules/green/_e.scss') }], 'scss', testUri, workspaceFolder
			);
		});

		test('SCSS node package resolving', async () => {
			let ls = getSCSSLS();
			let testUri = getTestResource('about.scss');
			let workspaceFolder = getTestResource('');
			await assertLinks(ls, `@use "pkg:bar"`,
				[{ range: newRange(5, 14), target: getTestResource('node_modules/bar/styles/index.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:bar/colors"`,
				[{ range: newRange(5, 21), target: getTestResource('node_modules/bar/styles/colors.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:bar/colors.scss"`,
				[{ range: newRange(5, 26), target: getTestResource('node_modules/bar/styles/colors.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:@foo/baz"`,
				[{ range: newRange(5, 19), target: getTestResource('node_modules/@foo/baz/styles/index.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:@foo/baz/colors"`,
				[{ range: newRange(5, 26), target: getTestResource('node_modules/@foo/baz/styles/colors.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:@foo/baz/colors.scss"`,
				[{ range: newRange(5, 31), target: getTestResource('node_modules/@foo/baz/styles/colors.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:@foo/baz/button"`,
				[{ range: newRange(5, 26), target: getTestResource('node_modules/@foo/baz/styles/button.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:@foo/baz/button.scss"`,
				[{ range: newRange(5, 31), target: getTestResource('node_modules/@foo/baz/styles/button.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:root-sass"`,
				[{ range: newRange(5, 20), target: getTestResource('node_modules/root-sass/styles/index.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:root-style"`,
				[{ range: newRange(5, 21), target: getTestResource('node_modules/root-style/styles/index.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:bar-pattern/anything"`,
				[{ range: newRange(5, 31), target: getTestResource('node_modules/bar-pattern/styles/anything.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:bar-pattern/anything.scss"`,
				[{ range: newRange(5, 36), target: getTestResource('node_modules/bar-pattern/styles/anything.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:bar-pattern/theme/dark.scss"`,
				[{ range: newRange(5, 38), target: getTestResource('node_modules/bar-pattern/styles/theme/dark.scss')}], 'scss', testUri, workspaceFolder
			);
			await assertLinks(ls, `@use "pkg:conditional"`,
				[{ range: newRange(5, 22), target: getTestResource('node_modules/conditional/_index.scss')}], 'scss', testUri, workspaceFolder
			);
		});

		test('SCSS node package resolving through exports without the pkg: prefix', async () => {
			let ls = getSCSSLS();
			let testUri = getTestResource('about.scss');
			let workspaceFolder = getTestResource('');

			async function assertUseLink(url: string, target: string) {
				const quoted = `"${url}"`;
				await assertLinks(ls, `@use ${quoted}`,
					[{ range: newRange(5, 5 + quoted.length), target: getTestResource(target) }], 'scss', testUri, workspaceFolder
				);
			}

			// A string subpath pattern pointing into a build folder: "./static/*": "./build/static/*"
			await assertUseLink('@foo/build-exports/static/styles/theme', 'node_modules/@foo/build-exports/build/static/styles/theme.scss');
			await assertUseLink('@foo/build-exports/static/styles/theme.scss', 'node_modules/@foo/build-exports/build/static/styles/theme.scss');
			// The expanded pattern has no file extension, so partials and nested paths are resolved like Sass does
			await assertUseLink('@foo/build-exports/static/styles/mixins', 'node_modules/@foo/build-exports/build/static/styles/_mixins.scss');
			await assertUseLink('@foo/build-exports/static/styles/constants/colors', 'node_modules/@foo/build-exports/build/static/styles/constants/colors.scss');
			// Conditional exports and the root export work without the prefix as well
			await assertUseLink('@foo/build-exports/theme', 'node_modules/@foo/build-exports/build/static/styles/theme.scss');
			await assertUseLink('@foo/build-exports', 'node_modules/@foo/build-exports/build/static/styles/_index.scss');
			// "./node/*": "./build/node/*.js" is no stylesheet, so the plain node_modules path is used as before
			await assertUseLink('@foo/build-exports/node/helpers', 'node_modules/@foo/build-exports/node/helpers');
			// The pkg: prefix supports string subpath patterns too
			await assertUseLink('pkg:@foo/build-exports/static/styles/theme', 'node_modules/@foo/build-exports/build/static/styles/theme.scss');
		});

		test('SCSS node package exports pattern precedence and exclusions', async () => {
			let ls = getSCSSLS();
			let testUri = getTestResource('about.scss');
			let workspaceFolder = getTestResource('');
			const pkg = '@foo/export-patterns';

			async function assertUseLink(url: string, target: string | undefined) {
				const quoted = `"${url}"`;
				await assertLinks(ls, `@use ${quoted}`,
					target ? [{ range: newRange(5, 5 + quoted.length), target: getTestResource(`node_modules/${pkg}/${target}`) }] : [], 'scss', testUri, workspaceFolder
				);
			}

			for (const prefix of ['', 'pkg:']) {
				await assertUseLink(`${prefix}${pkg}/styles/b`, 'general/b.scss');
				// "./styles/*-theme" is more specific than "./styles/*", although both have the same prefix
				await assertUseLink(`${prefix}${pkg}/styles/a-theme`, 'special/a.scss');
				// The `.scss` suffix is optional in the import, so it makes a pattern more specific only as a tie-breaker
				await assertUseLink(`${prefix}${pkg}/mixed/b`, 'general/b.scss');
				await assertUseLink(`${prefix}${pkg}/mixed/a-me`, 'special/a.scss');
				// Every `*` in the target is replaced
				await assertUseLink(`${prefix}${pkg}/themes/dark`, 'themes/dark/dark.scss');
			}
			// A `null` target excludes the subpath and must not fall through to "./styles/*"
			for (const subpath of ['styles/private/a', 'styles/closed', 'styles/closed.scss']) {
				await assertUseLink(`pkg:${pkg}/${subpath}`, undefined);
				// Without the prefix the plain node_modules path is used as before
				await assertUseLink(`${pkg}/${subpath}`, subpath);
			}
			// A package.json without an object must not break the links of the document
			await assertLinks(ls, '@use "@foo/null-package/a"',
				[{ range: newRange(5, 26), target: getTestResource('node_modules/@foo/null-package/a') }], 'scss', testUri, workspaceFolder
			);
		});

	});

	suite('Symbols', () => {

		test('scss document symbols', () => {
			const ls = getSCSSLS();

			// Incomplete Mixin
			assertDocumentSymbols(ls, '@mixin foo { }', [{ name: 'foo', kind: SymbolKind.Method, range: newRange(0, 14), selectionRange: newRange(7, 10) }]);
			assertDocumentSymbols(ls, '@mixin {}', [{ name: '<undefined>', kind: SymbolKind.Method, range: newRange(0, 9), selectionRange: newRange(0, 0) }]);

			// Assigning a variable of another module does not declare a symbol
			assertDocumentSymbols(ls, 'lib.$a: 1; $b: 2;', [{ name: '$b', kind: SymbolKind.Variable, range: newRange(11, 16), selectionRange: newRange(11, 13) }], 'scss');

		});
	});

	suite('Color', () => {

		test('color symbols', () => {
			const ls = getSCSSLS();
			assertColorSymbols(ls, '$colors: (blue: $blue,indigo: $indigo)'); // issue #47209
		});
	});

});
