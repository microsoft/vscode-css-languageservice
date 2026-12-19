/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

'use strict';

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import { Hover, TextDocument, getCSSLanguageService, getLESSLanguageService, getSCSSLanguageService, newCSSDataProvider } from '../../cssLanguageService.js';
import { HoverSettings } from '../../cssLanguageTypes.js';
import { BaselineImages } from '../../languageFacts/facts.js';

function assertHover(value: string, expected: Hover, languageId = 'css', hoverSettings?: HoverSettings): void {
	let offset = value.indexOf('|');
	value = value.substr(0, offset) + value.substr(offset + 1);
	const ls = languageId === 'css' ? getCSSLanguageService() : languageId === 'less' ? getLESSLanguageService() : getSCSSLanguageService();

	const document = TextDocument.create(`test://foo/bar.${languageId}`, languageId, 1, value);
	const hoverResult = ls.doHover(document, document.positionAt(offset), ls.parseStylesheet(document), hoverSettings);
	assert.ok(hoverResult);

	if (hoverResult!.range && expected.range) {
		assert.equal(hoverResult!.range, expected.range);
	}
	assert.deepEqual(hoverResult!.contents, expected.contents);
}

suite('CSS Hover', () => {
	test('color function hover covers the name and leaves the arguments to the declaration', () => {
		const ls = getCSSLanguageService();
		const text = 'rect { fill: color-mix(in hsl longer hue, red, blue); }';
		const document = TextDocument.create('test://foo/bar.css', 'css', 1, text);
		const sheet = ls.parseStylesheet(document);
		const hover = (token: string) => ls.doHover(document, document.positionAt(text.indexOf(token) + 1), sheet);
		const result = hover('color-mix');
		assert.ok(result?.range && typeof result.contents === 'object' && 'kind' in result.contents);
		assert.equal(document.getText(result.range), 'color-mix');
		assert.match(result.contents.value, /polar color space/);
		assert.match(result.contents.value, /color_value\/color-mix/);
		assert.deepEqual(hover('red'), hover('fill'));
	});

	test('color functions accept ASCII property casing without overriding exact provider entries', () => {
		const provider = newCSSDataProvider({
			version: 1.1,
			properties: [
				{ name: 'FiLl', description: 'Custom entry' },
				{ name: '--accent', restrictions: ['color'] },
				{ name: 'k', restrictions: ['color'] }
			]
		});
		const ls = getCSSLanguageService({ customDataProviders: [provider] });
		const hover = (property: string) => {
			const text = `rect { ${property}: color-mix(in srgb, red, blue); }`;
			const document = TextDocument.create('test://foo/bar.css', 'css', 1, text);
			return ls.doHover(document, document.positionAt(text.indexOf('color-mix')), ls.parseStylesheet(document));
		};
		assert.deepEqual(hover('FILL'), hover('fill'));
		assert.deepEqual(hover('FiLl')?.contents, { kind: 'markdown', value: 'Custom entry' });
		assert.strictEqual(hover('--ACCENT'), null);
		assert.strictEqual(hover('K'), null);
	});

	test('color function hover respects documentation settings', () => {
		assertHover('a { color: var(--accent, R|GB(from red r g b)) }', {
			contents: { kind: 'markdown', value: '[MDN Reference](https://developer.mozilla.org/docs/Web/CSS/Reference/Values/color_value/rgb)' }
		}, 'css', { documentation: false });
	});

	test('unrelated and locally defined functions keep the property hover', () => {
		const ls = getSCSSLanguageService();
		for (const [languageId, text] of [
			['scss', 'a { width: rgb(1, 2, 3) }'],
			['scss', 'a { color: theme.rgb(1, 2, 3) }'],
			['scss', '@function rgb($r, $g, $b) { @return red; } a { color: rgb(1, 2, 3) }'],
			['vue', '@function rgb($r, $g, $b) { @return red; } a { color: rgb(1, 2, 3) }']
		]) {
			const document = TextDocument.create(`test://foo/bar.${languageId}`, languageId, 1, text);
			const sheet = ls.parseStylesheet(document);
			const hover = (offset: number) => ls.doHover(document, document.positionAt(offset), sheet);
			const property = hover(text.lastIndexOf(':') - 1);
			assert.ok(property);
			assert.deepEqual(hover(text.lastIndexOf('rgb') + 1), property);
		}
	});

	test('basic', () => {
		assertHover('.test { |color: blue; }', {
			contents: {
				kind: 'markdown',
				value:
					`Sets the color of an element's text\n\n![Baseline icon](${BaselineImages.BASELINE_HIGH}) _Widely available across major browsers (Baseline since 2015)_\n\nSyntax: &lt;color&gt;\n\n[MDN Reference](https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/color)`,
			},
		});
		assertHover(
			'.test { |color: blue; }',
			{
				contents: {
					kind: 'markdown',
					value: '[MDN Reference](https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/color)',
				},
			},
			undefined,
			{ documentation: false },
		);
		assertHover(
			'.test { |color: blue; }',
			{
				contents: {
					kind: 'markdown',
					value: `Sets the color of an element's text\n\n![Baseline icon](${BaselineImages.BASELINE_HIGH}) _Widely available across major browsers (Baseline since 2015)_\n\nSyntax: &lt;color&gt;`,
				},
			},
			undefined,
			{ references: false },
		);

		/**
		 * Reenable after converting specificity to use MarkupContent
		 */

		// assertHover('.test:h|over { color: blue; }', {
		// 	contents: `Applies while the user designates an element with a pointing device, but does not necessarily activate it. For example, a visual user agent could apply this pseudo-class when the cursor (mouse pointer) hovers over a box generated by the element.`
		// });

		// assertHover('.test::a|fter { color: blue; }', {
		// 	contents: `Represents a styleable child pseudo-element immediately after the originating element’s actual content.`
		// });
	});

	test('functional pseudo selector arguments', () => {
		for (const language of ['css', 'scss', 'less']) {
			assertHover('.|foo:not(.bar) {}', {
				contents: [{ language: 'html', value: '<element class="foo" :not(.bar)>' }, '[Selector Specificity](https://developer.mozilla.org/docs/Web/CSS/Specificity): (0, 2, 0)'],
			}, language);
		}
	});

	test('specificity', () => {
		assertHover('.|foo {}', {
			contents: [{ language: 'html', value: '<element class="foo">' }, '[Selector Specificity](https://developer.mozilla.org/docs/Web/CSS/Specificity): (0, 1, 0)'],
		});
	});

	test('nested', () => {
		assertHover(
			'div { d|iv {} }',
			{
				contents: [{ language: 'html', value: '<div>\n  …\n    <div>' }, '[Selector Specificity](https://developer.mozilla.org/docs/Web/CSS/Specificity): (0, 0, 1)'],
			},
			'css',
		);
		assertHover(
			'.foo{ .bar{ @media only screen{ .|bar{ } } } }',
			{
				contents: [
					{
						language: 'html',
						value: '@media only screen\n<element class="foo">\n  …\n    <element class="bar">\n      …\n        <element class="bar">',
					},
					'[Selector Specificity](https://developer.mozilla.org/docs/Web/CSS/Specificity): (0, 1, 0)',
				],
			},
			'css',
		);

		assertHover(
			'@scope (.foo) to (.bar) { .|baz{ } }',
			{
				contents: [
					{
						language: 'html',
						value: '@scope .foo → .bar\n<element class="baz">',
					},
					'[Selector Specificity](https://developer.mozilla.org/docs/Web/CSS/Specificity): (0, 1, 0)',
				],
			},
			'css',
		);

		assertHover(
			'@scope (.from) to (.to) { .foo { @media print { .bar { @media only screen{ .|bar{ } } } } } }',
			{
				contents: [
					{
						language: 'html',
						value: '@scope .from → .to\n@media print\n@media only screen\n<element class="foo">\n  …\n    <element class="bar">\n      …\n        <element class="bar">',
					},
					'[Selector Specificity](https://developer.mozilla.org/docs/Web/CSS/Specificity): (0, 1, 0)',
				],
			},
			'css',
		);
	});
});

suite('SCSS Hover', () => {
	test('@at-root', () => {
		assertHover(
			'.test { @|at-root { }',
			{
				contents: [],
			},
			'scss',
		);
	});
});
