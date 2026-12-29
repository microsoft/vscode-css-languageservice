/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import * as path from 'path';
import { fileURLToPath } from 'node:url';
import {
	getCSSLanguageService,
	LanguageSettings, PropertyCompletionContext, PropertyValueCompletionContext, URILiteralCompletionContext, ImportPathCompletionContext,
	TextDocument, CompletionList, Position, CompletionItemKind, InsertTextFormat, Range, Command, MarkupContent, MixinReferenceCompletionContext, getSCSSLanguageService, getLESSLanguageService, ICSSDataProvider, newCSSDataProvider
} from '../../cssLanguageService.js';
import { BaselineImages } from '../../languageFacts/facts.js';
import { getDocumentContext } from '../testUtil/documentContext.js';
import { URI } from 'vscode-uri';
import { getFsProvider } from '../testUtil/fsProvider.js';
import { TextEdit } from 'vscode-languageserver-types';
import { ExpectedCompetions, testCompletionFor } from '../testUtil/completion.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

suite('CSS - Completion', () => {

	test('color completion offers the xyz color space', async function () {
		await testCompletionFor('.foo { color: col|; }', {
			items: [
				{ label: 'color', kind: CompletionItemKind.Function, insertTextFormat: InsertTextFormat.Snippet, resultText: '.foo { color: color(${1|srgb,srgb-linear,display-p3,a98-rgb,prophoto-rgb,rec2020,xyz,xyz-d50,xyz-d65|} ${2:red} ${3:green} ${4:blue}); }' }
			]
		});
	});

	test('relative color completion offers the xyz color space', async function () {
		await testCompletionFor('.foo { color: col|; }', {
			items: [
				{ label: 'color relative', kind: CompletionItemKind.Function, insertTextFormat: InsertTextFormat.Snippet, resultText: '.foo { color: color(from ${1:color} ${2|srgb,srgb-linear,display-p3,a98-rgb,prophoto-rgb,rec2020,xyz,xyz-d50,xyz-d65|} ${3:r} ${4:g} ${5:b}); }' }
			]
		});
	});



	test('stylesheet', async function () {
		await testCompletionFor('| ', {
			items: [
				{ label: '@import', resultText: '@import ' },
				{ label: '@keyframes', resultText: '@keyframes ' },
				{ label: 'div', resultText: 'div ' }
			]
		});
		await testCompletionFor('| body {', {
			items: [
				{ label: '@import', resultText: '@import body {' },
				{ label: '@keyframes', resultText: '@keyframes body {' },
				{ label: 'html', resultText: 'html body {' }
			]
		});
		await testCompletionFor('h| {', {
			items: [
				{ label: 'html', resultText: 'html {' }
			]
		});
		await testCompletionFor('.foo |{ ', {
			items: [
				{ label: 'html', resultText: '.foo html{ ' },
				{ notAvailable: true, label: 'display' }
			]
		});
	});
	test('selectors', async function () {
		await testCompletionFor('a:h| ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('a::h| ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('a::| ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('a:| ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('a:|hover ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('a::| foo { }', { // #104111
			items: [
				{ label: ':hover', resultText: 'a:hover foo { }' },
				{ label: '::after', resultText: 'a::after foo { }' }
			]
		});
		await testCompletionFor('a:| foo { }', { // #104111
			items: [
				{ label: ':hover', resultText: 'a:hover foo { }' },
				{ label: '::after', resultText: 'a::after foo { }' }
			]
		});
		await testCompletionFor('a#| ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('a.| ', {
			items: [
				{ label: ':hover', resultText: 'a:hover ' },
				{ label: '::after', resultText: 'a::after ' }
			]
		});
		await testCompletionFor('.a:| ', {
			items: [
				{ label: ':hover', resultText: '.a:hover ' },
				{ label: '::after', resultText: '.a::after ' }
			]
		});
		await testCompletionFor('.a { .b:| }', {
			items: [
				{ label: ':hover', resultText: '.a { .b:hover }' },
				{ label: '::after', resultText: '.a { .b::after }' }
			]
		});
		await testCompletionFor('.a { div:h| {} }', {
			items: [
				{ label: ':hover', resultText: '.a { div:hover {} }' }
			]
		});
	});
	test('properties', async function () {
		await testCompletionFor('body {|', {
			items: [
				{ label: 'display', resultText: 'body {display: ' },
				{ label: 'background', resultText: 'body {background: ' }
			]
		});
		await testCompletionFor('body { ver|', {
			items: [
				{ label: 'vertical-align', resultText: 'body { vertical-align: ' }
			]
		});
		await testCompletionFor('body { vertical-ali|gn', {
			items: [
				{ label: 'vertical-align', resultText: 'body { vertical-align: ' }
			]
		});
		await testCompletionFor('body { vertical-align|', {
			items: [
				{ label: 'vertical-align', resultText: 'body { vertical-align: ' }
			]
		});
		await testCompletionFor('body { vertical-align|: bottom;}', {
			items: [
				{ label: 'vertical-align', resultText: 'body { vertical-align: bottom;}' }
			]
		});
		await testCompletionFor('body { trans| ', {
			items: [
				{ label: 'transition', resultText: 'body { transition:  ' }
			]
		});
	});
	test('MDN properties', async function () {
		await testCompletionFor('body { m|', {
			items: [
				{ label: 'mask', resultText: 'body { mask: ' },
				{ label: 'mask-border', resultText: 'body { mask-border: ' },
				{ label: '-webkit-mask', resultText: 'body { -webkit-mask: ' }
			]
		});
	});
	test('values', async function () {
		await testCompletionFor('body { vertical-align:| bottom;}', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align:bottom bottom;}' },
				{ label: '0cm', resultText: 'body { vertical-align:0cm bottom;}' }
			]
		});
		await testCompletionFor('body { vertical-align: |bottom;}', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align: bottom;}' },
				{ label: '0cm', resultText: 'body { vertical-align: 0cm;}' }
			]
		});
		await testCompletionFor('body { vertical-align: bott|', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align: bottom' }
			]
		});
		await testCompletionFor('body { vertical-align: bott|om }', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align: bottom }' }
			]
		});
		await testCompletionFor('body { vertical-align: bottom| }', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align: bottom }' }
			]
		});
		await testCompletionFor('body { vertical-align:bott|', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align:bottom' }
			]
		});
		await testCompletionFor('body { vertical-align: bottom|; }', {
			items: [
				{ label: 'bottom', resultText: 'body { vertical-align: bottom; }' }
			]
		});
		await testCompletionFor('body { vertical-align: bottom;| }', {
			count: 0
		});
		await testCompletionFor('body { vertical-align: bottom; |}', {
			items: [
				{ label: 'display', resultText: 'body { vertical-align: bottom; display: }' }
			]
		});
		await testCompletionFor('.head { background-image: |}', {
			items: [
				{ label: 'url()', resultText: '.head { background-image: url($1)}' }
			]
		});
		await testCompletionFor('#id { justify-content: |', {
			items: [
				{ label: 'center', resultText: '#id { justify-content: center' },
				{ label: 'start', resultText: '#id { justify-content: start' },
				{ label: 'end', resultText: '#id { justify-content: end' },
				{ label: 'left', resultText: '#id { justify-content: left' },
				{ label: 'right', resultText: '#id { justify-content: right' },
				{ label: 'space-evenly', resultText: '#id { justify-content: space-evenly' }
			]
		});
		await testCompletionFor('.foo { te:n| }', {
			items: [
				{ label: 'n', notAvailable: true }
			]
		});
	});
	test('functions', async function () {
		await testCompletionFor('@keyframes fadeIn { 0% { transform: s|', {
			items: [
				{ label: 'scaleX()', resultText: '@keyframes fadeIn { 0% { transform: scaleX($1)', insertTextFormat: InsertTextFormat.Snippet }
			]
		});
	});
	test('positions', async function () {
		await testCompletionFor('html { background-position: t|', {
			items: [
				{ label: 'top', resultText: 'html { background-position: top' },
				{ label: 'right', resultText: 'html { background-position: right' }
			]
		});
	});
	test('units', async function () {
		await testCompletionFor('body { vertical-align: 9| }', {
			items: [
				{ label: '9cm', resultText: 'body { vertical-align: 9cm }' }
			]
		});
		await testCompletionFor('body { vertical-align: 1.2| }', {
			items: [
				{ label: '1.2em', resultText: 'body { vertical-align: 1.2em }' }
			]
		});
		await testCompletionFor('body { vertical-align: 1|0 }', {
			items: [
				{ label: '1cm', resultText: 'body { vertical-align: 1cm }' }
			]
		});
		await testCompletionFor('body { vertical-align: 10c| }', {
			items: [
				{ label: '10cm', resultText: 'body { vertical-align: 10cm }' }
			]
		});
		await testCompletionFor('body { top: -2px| }', {
			items: [
				{ label: '-2px', resultText: 'body { top: -2px }' }
			]
		});
	});
	test('unknown', async function () {
		await testCompletionFor('body { notexisting: |;}', {
			count: 0
		});
		await testCompletionFor('.foo { unknown: foo; } .bar { unknown:| }', {
			items: [
				{ label: 'foo', kind: CompletionItemKind.Value, resultText: '.foo { unknown: foo; } .bar { unknown:foo }' }
			]
		});
	});
	test('colors', async function () {
		await testCompletionFor('body { border-right: |', {
			items: [
				{ label: 'cyan', resultText: 'body { border-right: cyan' },
				{ label: 'dotted', resultText: 'body { border-right: dotted' },
				{ label: '0em', resultText: 'body { border-right: 0em' }
			]
		});
		await testCompletionFor('body { border-right: cyan| dotted 2em ', {
			items: [
				{ label: 'cyan', resultText: 'body { border-right: cyan dotted 2em ' },
				{ label: 'darkcyan', resultText: 'body { border-right: darkcyan dotted 2em ' }
			]
		});
		await testCompletionFor('body { border-right: dotted 2em |', {
			items: [
				{ label: 'cyan', resultText: 'body { border-right: dotted 2em cyan' }
			]
		});
		await testCompletionFor('.foo { background-color: #123456; } .bar { background-color:| }', {
			items: [
				{ label: '#123456', kind: CompletionItemKind.Color, resultText: '.foo { background-color: #123456; } .bar { background-color:#123456 }' }
			]
		});
		await testCompletionFor('.bar { background-color: #123| }', {
			items: [
				{ label: '#123', notAvailable: true }
			]
		});
		await testCompletionFor('.foo { background-color: r|', {
			items: [
				{ label: 'rgb', detail: 'rgb($red $green $blue / $alpha)', documentation: 'Creates a Color from red, green, blue, and alpha values.', kind: CompletionItemKind.Function, resultText: '.foo { background-color: rgb(${1:red} ${2:green} ${3:blue} / ${4:alpha})' },
				{ label: 'rgba', kind: CompletionItemKind.Function, resultText: '.foo { background-color: rgba(${1:red}, ${2:green}, ${3:blue}, ${4:alpha})' },
				{ label: 'rgb relative', kind: CompletionItemKind.Function, resultText: '.foo { background-color: rgb(from ${1:color} ${2:r} ${3:g} ${4:b})' },
				{ label: 'red', kind: CompletionItemKind.Color, resultText: '.foo { background-color: red' },
			]
		});
	});
	test('color functions are proposed once each', async function () {
		// assertCompletion fails a label that shows up more than once, so these also
		// cover lab/lch having been registered twice with conflicting signatures.
		await testCompletionFor('.foo { background-color: l|', {
			items: [
				{ label: 'lab', kind: CompletionItemKind.Function, detail: 'lab($lightness $a $b)', resultText: '.foo { background-color: lab(${1:lightness} ${2:a} ${3:b})' },
				{ label: 'lab relative', kind: CompletionItemKind.Function, detail: 'lab(from $color $lightness $a $b)', resultText: '.foo { background-color: lab(from ${1:color} ${2:l} ${3:a} ${4:b})' },
				{ label: 'lch', kind: CompletionItemKind.Function, detail: 'lch($lightness $chroma $hue)', resultText: '.foo { background-color: lch(${1:lightness} ${2:chroma} ${3:hue})' },
				{ label: 'lch relative', kind: CompletionItemKind.Function, detail: 'lch(from $color $lightness $chroma $hue)', resultText: '.foo { background-color: lch(from ${1:color} ${2:l} ${3:c} ${4:h})' },
			]
		});
		await testCompletionFor('.foo { color: o|', {
			items: [
				{ label: 'oklab', kind: CompletionItemKind.Function, resultText: '.foo { color: oklab(${1:lightness} ${2:a} ${3:b})' },
				{ label: 'oklch', kind: CompletionItemKind.Function, resultText: '.foo { color: oklch(${1:lightness} ${2:chroma} ${3:hue})' },
			]
		});
	});
	test('custom property suggestions can be disabled in property values', async function () {
		const settings = { completion: { triggerPropertyValueCompletion: true, suggestCustomProperties: false } };
		await testCompletionFor(':root { --myvar: red; } body { color: |', {
			items: [{ label: '--myvar', notAvailable: true }, { label: 'red' }]
		}, settings);
	});

	test('disabling custom properties skips declared and referenced names inside var()', async function () {
		const settings = { completion: { triggerPropertyValueCompletion: true, suggestCustomProperties: false } };
		await testCompletionFor(':root { --myvar: red; } a { color: var(--external); } body { color: var(|', {
			items: [{ label: '--myvar', notAvailable: true }, { label: '--external', notAvailable: true }]
		}, settings);
	});

	test('disabling custom properties preserves preprocessor variables', async function () {
		const settings = { completion: { triggerPropertyValueCompletion: true, suggestCustomProperties: false } };
		for (const [language, variable] of [['scss', '$accent'], ['less', '@accent']]) {
			await testCompletionFor(`${variable}: red; :root { --myvar: red; } a { color: |`, {
				items: [{ label: '--myvar', notAvailable: true }, { label: variable }]
			}, settings, `test://test/test.${language}`);
		}
	});

	test('per-call settings can re-enable configured custom property suggestions', function () {
		const ls = getCSSLanguageService();
		ls.configure({ completion: { triggerPropertyValueCompletion: true, suggestCustomProperties: false } });
		const text = ':root { --theme: red; } a { color: var(';
		const document = TextDocument.create('test://test/test.css', 'css', 1, text);
		const position = document.positionAt(text.length);
		const stylesheet = ls.parseStylesheet(document);
		const hasTheme = (list: CompletionList) => list.items.some(item => item.label === '--theme');
		assert.ok(!hasTheme(ls.doComplete(document, position, stylesheet)));
		assert.ok(hasTheme(ls.doComplete(document, position, stylesheet, { triggerPropertyValueCompletion: true, suggestCustomProperties: true })));
		assert.ok(!hasTheme(ls.doComplete(document, position, stylesheet)));
	});

	test('variables', async function () {
		await testCompletionFor(':root { --myvar: red; } body { color: |', {
			items: [
				{ label: '--myvar', documentation: 'red', resultText: ':root { --myvar: red; } body { color: var(--myvar)' },
			]
		});
		await testCompletionFor('body { --myvar: 0px; border-right: var| ', {
			items: [
				{ label: '--myvar', documentation: '0px', resultText: 'body { --myvar: 0px; border-right: var(--myvar) ' },
			]
		});
		await testCompletionFor('body { --myvar: 0px; border-right: var(| ', {
			items: [
				{ label: '--myvar', documentation: '0px', resultText: 'body { --myvar: 0px; border-right: var(--myvar ' },
			]
		});
		await testCompletionFor('a { color: | } :root { --bg-color: red; } ', {
			items: [
				{ label: '--bg-color', documentation: 'red', resultText: 'a { color: var(--bg-color) } :root { --bg-color: red; } ' },
			]
		});
		await testCompletionFor('body { border-left: --borderwidth; border-right: var(| ', {
			items: [
				{ label: '--borderwidth', documentation: undefined, resultText: 'body { border-left: --borderwidth; border-right: var(--borderwidth ' },
			]
		});
		await testCompletionFor('a { color: | } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }', {
			items: [
				{ label: '--color-hex3', kind: CompletionItemKind.Color, resultText: 'a { color: var(--color-hex3) } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }' },
				{ label: '--color-hex4', kind: CompletionItemKind.Color, resultText: 'a { color: var(--color-hex4) } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }' },
				{ label: '--color-hex6', kind: CompletionItemKind.Color, resultText: 'a { color: var(--color-hex6) } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }' },
				{ label: '--color-hex8', kind: CompletionItemKind.Color, resultText: 'a { color: var(--color-hex8) } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }' },
				{ label: '--color-named', kind: CompletionItemKind.Color, resultText: 'a { color: var(--color-named) } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }' },
				{ label: '--color-keyword', kind: CompletionItemKind.Color, resultText: 'a { color: var(--color-keyword) } :root { --color-hex3: #f00; --color-hex4: #F007; --color-hex6: #ff0000; --color-hex8: #ff000077; --color-named: black; --color-keyword: currentColor; }' },
			]
		});
		await testCompletionFor('a { color: | } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }', {
			items: [
				{ label: '--border-hex3', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-hex3) } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }' },
				{ label: '--border-hex4', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-hex4) } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }' },
				{ label: '--border-hex6', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-hex6) } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }' },
				{ label: '--border-hex8', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-hex8) } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }' },
				{ label: '--border-named', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-named) } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }' },
				{ label: '--border-keyword', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-keyword) } :root { --border-hex3: solid #f00 1px; --border-hex4: solid #F007 1px; --border-hex6: 1px #ff0000 solid; --border-hex8: #ff000077 #ff000077; --border-named: solid black 1px; --border-keyword: currentColor wavy; }' },
			]
		});
		await testCompletionFor('a { color: | } :root { --color-rgb: rgb(255 0 125 / 50%); }', {
			items: [
				{ label: '--color-rgb', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--color-rgb) } :root { --color-rgb: rgb(255 0 125 / 50%); }' },
			]
		});
		await testCompletionFor('a { color: | } :root { --border-rgb: solid rgb(255 0 125 / 50%) 2px; }', {
			items: [
				{ label: '--border-rgb', kind: CompletionItemKind.Variable, resultText: 'a { color: var(--border-rgb) } :root { --border-rgb: solid rgb(255 0 125 / 50%) 2px; }' },
			]
		});
	});
	test('support', async function () {
		await testCompletionFor('@supports (display: flex) { |', {
			items: [
				{ label: 'html', resultText: '@supports (display: flex) { html' },
				{ label: 'display', notAvailable: true }
			]
		});
		await testCompletionFor('@supports (| ) { }', {
			items: [
				{ label: 'display', resultText: '@supports (display:  ) { }' },
			]
		});
		await testCompletionFor('@supports (di| ) { }', {
			items: [
				{ label: 'display', resultText: '@supports (display:  ) { }' },
			]
		});
		await testCompletionFor('@supports (display: | ) { }', {
			items: [
				{ label: 'flex', resultText: '@supports (display: flex ) { }' },
			]
		});
		await testCompletionFor('@supports (display: flex ) | { }', {
			items: [
				{ label: 'display', notAvailable: true },
			]
		});
		await testCompletionFor('@supports |(display: flex ) { }', {
			items: [
				{ label: 'display', notAvailable: true },
			]
		});
	});

	test('suggestParticipants', async function () {
		await testCompletionFor('html { bac|', {
			participant: {
				onProperty: [{ propertyName: 'bac', range: newRange(7, 10) }],
				onPropertyValue: []
			}
		});
		await testCompletionFor('html { disp|lay: none', {
			participant: {
				onProperty: [{ propertyName: 'disp', range: newRange(7, 11) }],
				onPropertyValue: []
			}
		});
		await testCompletionFor('html { background-position: t|', {
			items: [
				{ label: 'center' },
			],
			participant: {
				onProperty: [],
				onPropertyValue: [{ propertyName: 'background-position', propertyValue: 't', range: newRange(28, 29) }]
			}
		});

		await testCompletionFor(`html { background-image: url(|)`, {
			count: 0,
			participant: {
				onURILiteralValue: [{ uriValue: '', position: Position.create(0, 29), range: newRange(29, 29) }]
			}
		});
		await testCompletionFor(`html { background-image: url('|')`, {
			count: 0,
			participant: {
				onURILiteralValue: [{ uriValue: `''`, position: Position.create(0, 30), range: newRange(29, 31) }]
			}
		});
		await testCompletionFor(`html { background-image: url("b|")`, {
			count: 0,
			participant: {
				onURILiteralValue: [{ uriValue: `"b"`, position: Position.create(0, 31), range: newRange(29, 32) }]
			}
		});
		await testCompletionFor(`html { background: url("b|"`, {
			count: 0,
			participant: {
				onURILiteralValue: [{ uriValue: `"b"`, position: Position.create(0, 25), range: newRange(23, 26) }]
			}
		});

		await testCompletionFor(`@import './|'`, {
			count: 0,
			participant: {
				onImportPath: [{ pathValue: `'./'`, position: Position.create(0, 11), range: newRange(8, 12) }]
			}
		});
		await testCompletionFor(`@import "./|";`, {
			count: 0,
			participant: {
				onImportPath: [{ pathValue: `"./"`, position: Position.create(0, 11), range: newRange(8, 12) }]
			}
		});
		await testCompletionFor(`@import "./|foo";`, {
			count: 0,
			participant: {
				onImportPath: [{ pathValue: `"./foo"`, position: Position.create(0, 11), range: newRange(8, 15) }]
			}
		});
	});

	test('Property completeness', async () => {
		await testCompletionFor('html { text-decoration:|', {
			items: [
				{ label: 'none' }
			]
		});
		await testCompletionFor('body { disp| ', {
			items: [
				{ label: 'display', resultText: 'body { display:  ', command: { title: 'Suggest', command: 'editor.action.triggerSuggest' } }
			]
		});
		await testCompletionFor('body { disp| ', {
			items: [
				{ label: 'display', resultText: 'body { display: $0; ', command: { title: 'Suggest', command: 'editor.action.triggerSuggest' } }
			]
		}, {});
		await testCompletionFor('body { disp| ', {
			items: [
				{ label: 'display', resultText: 'body { display: $0; ', command: { title: 'Suggest', command: 'editor.action.triggerSuggest' } }
			]
		}, { completion: undefined });
		await testCompletionFor('body { disp| ', {
			items: [
				{ label: 'display', resultText: 'body { display: $0; ', command: { title: 'Suggest', command: 'editor.action.triggerSuggest' } }
			]
		}, { completion: { triggerPropertyValueCompletion: true } });
		await testCompletionFor('body { disp| ', {
			items: [
				{ label: 'display', resultText: 'body { display: $0; ', command: undefined }
			]
		}, { completion: { triggerPropertyValueCompletion: false } });

		await testCompletionFor('body { disp| ', {
			items: [
				{ label: 'display', resultText: 'body { display:  ', command: undefined }
			]
		}, { completion: { triggerPropertyValueCompletion: false, completePropertyWithSemicolon: false } });
	});

	test('Completion description should include status, browser compat and references', async () => {
		await testCompletionFor('.foo { | }', {
			items: [
				{
					label: 'text-decoration-skip',
					documentation: {
						kind: 'markdown',
						value:
								`🚨️️️ Property is obsolete. Avoid using it.\n\nThe text\\-decoration\\-skip CSS property specifies what parts of the element’s content any text decoration affecting the element must skip over\\. It controls all text decoration lines drawn by the element and also any text decoration lines drawn by its ancestors\\.\n\nSyntax: none | \\[ objects || \\[ spaces | \\[ leading\\-spaces || trailing\\-spaces \\] \\] || edges || box\\-decoration \\]\n\n[MDN Reference](https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/text-decoration-skip)`
					}
				},
				{
					label: 'user-select',
					documentation: {
						kind: 'markdown',
						value:
								`Controls the appearance of selection\\.\n\n![Baseline icon](${BaselineImages.BASELINE_LIMITED}) _Limited availability across major browsers (Not fully implemented in Safari)_\n\nSyntax: auto | text | none | all\n\n[MDN Reference](https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/user-select)`
					}
				},
				{
					label: 'box-ordinal-group',
					documentation: {
						kind: 'markdown',
						value:
								`🚨️️️ Property is obsolete. Avoid using it.\n\nThe box\\-ordinal\\-group CSS property assigns the flexbox\'s child elements to an ordinal group\\.\n\nSyntax: &lt;integer&gt;\n\n[MDN Reference](https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/box-ordinal-group)`
					}
				},
				{
					label: '-webkit-mask-image',
					documentation: {
						kind: 'markdown',
						value:
							'🚨️ Property is nonstandard. Avoid using it.\n\nSets the mask layer image of an element\\.\n\nSyntax: &lt;mask\\-reference&gt;\\#'
					}
				}
			]
		});
	});

	test(`Color swatch for variables that's color`, async () => {
		await testCompletionFor('.foo { --foo: #bbb; color: --| }', {
			items: [
				{
					label: '--foo',
					documentation: '#bbb',
					kind: CompletionItemKind.Color
				}
			]
		});

		await testCompletionFor('.foo { --foo: #bbbbbb; color: --| }', {
			items: [
				{
					label: '--foo',
					documentation: '#bbbbbb',
					kind: CompletionItemKind.Color
				}
			]
		});

		await testCompletionFor('.foo { --foo: red; color: --| }', {
			items: [
				{
					label: '--foo',
					documentation: 'red',
					kind: CompletionItemKind.Color
				}
			]
		});

		await testCompletionFor('.foo { --foo: RED; color: --| }', {
			items: [
				{
					label: '--foo',
					documentation: 'RED',
					kind: CompletionItemKind.Color
				}
			]
		});


		await testCompletionFor('.foo { --foo: #bbb; color: var(|) }', {
			items: [
				{
					label: '--foo',
					documentation: '#bbb',
					kind: CompletionItemKind.Color
				}
			]
		});
	});

	test('Seimicolon on property completion', async () => {
		await testCompletionFor('.foo { | }', {
			items: [
				{
					label: 'position',
					resultText: '.foo { position: $0; }'
				}
			]
		}, { completion: { triggerPropertyValueCompletion: true, completePropertyWithSemicolon: true } });

		await testCompletionFor('.foo { p| }', {
			items: [
				{
					label: 'position',
					resultText: '.foo { position: $0; }'
				}
			]
		}, { completion: { triggerPropertyValueCompletion: true, completePropertyWithSemicolon: true } });

		await testCompletionFor('.foo { p|o }', {
			items: [
				{
					label: 'position',
					resultText: '.foo { position:  }'
				}
			]
		}, { completion: { triggerPropertyValueCompletion: true, completePropertyWithSemicolon: true } });

		await testCompletionFor('.foo { p|os: relative; }', {
			items: [
				{
					label: 'position',
					resultText: '.foo { position: relative; }'
				}
			]
		}, { completion: { triggerPropertyValueCompletion: true, completePropertyWithSemicolon: true } });

		await testCompletionFor('.foo { p|: ; }', {
			items: [
				{
					label: 'position',
					resultText: '.foo { position: ; }'
				}
			]
		}, { completion: { triggerPropertyValueCompletion: true, completePropertyWithSemicolon: true } });

		await testCompletionFor('.foo { p|; }', {
			items: [
				{
					label: 'position',
					resultText: '.foo { position: ; }'
				}
			]
		}, { completion: { triggerPropertyValueCompletion: true, completePropertyWithSemicolon: true } });
	});

	// https://github.com/Microsoft/vscode/issues/71791
	test('Items that start with `-` are sorted lower than normal attribute values', async () => {
		await testCompletionFor('.foo { display: | }', {
			items: [
				// Enum with no prefix come before everything
				{ label: 'grid', sortText: ' ' },
				// Enum with prefix come next
				{ label: '-moz-grid', sortText: ' x' },
				{ label: '-ms-grid', sortText: ' x' },
				// Others come last
				{ label: 'inherit', sortText: undefined }
			]
		});
	});

	test('Properties sorted by relevance', async () => {
		const customData = [newCSSDataProvider({
			version: 1,
			properties: [
				{ name: 'foo', relevance: 93 },
				{ name: 'bar', relevance: 1 },
				{ name: '-webkit-bar', relevance: 12 },
				{ name: 'xoo' },
				{ name: 'bar2', relevance: 0 },
			]
		})];
		await testCompletionFor('.foo { | }', {
			items: [
				{ label: 'foo', sortText: 'd_a2' },
				{ label: 'bar', sortText: 'd_fe' },
				{ label: '-webkit-bar', sortText: 'x_f3' },
				{ label: 'xoo', sortText: 'd_cd' },
				{ label: 'bar2', sortText: 'd_ff' }
			]
		}, undefined, undefined, undefined, customData);
		assert.ok('d_a2' < 'd_fe');
	});

	const testFixturesPath = path.join(__dirname, '../../../../test');

	test('CSS url() Path completion', async function () {
		const testUri = URI.file(path.resolve(testFixturesPath, 'pathCompletionFixtures/about/about.css')).toString(true);
		const workspaceFolderUri = URI.file(path.resolve(testFixturesPath)).toString(true);

		await testCompletionFor('html { background-image: url("./|")', {
			items: [
				{ label: 'about.html', resultText: 'html { background-image: url("./about.html")' }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url('../|')`, {
			items: [
				{ label: 'about/', resultText: `html { background-image: url('../about/')` },
				{ label: 'index.html', resultText: `html { background-image: url('../index.html')` },
				{ label: 'src/', resultText: `html { background-image: url('../src/')` }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url('../src/a|')`, {
			items: [
				{ label: 'feature.js', resultText: `html { background-image: url('../src/feature.js')` },
				{ label: 'data/', resultText: `html { background-image: url('../src/data/')` },
				{ label: 'test.js', resultText: `html { background-image: url('../src/test.js')` }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url('../src/data/f|.asar')`, {
			items: [
				{ label: 'foo.asar', resultText: `html { background-image: url('../src/data/foo.asar')` }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url('|')`, {
			items: [
				{ label: 'about.html', resultText: `html { background-image: url('about.html')` },
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url('/|')`, {
			items: [
				{ label: 'pathCompletionFixtures/', resultText: `html { background-image: url('/pathCompletionFixtures/')` }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url('/pathCompletionFixtures/|')`, {
			items: [
				{ label: 'about/', resultText: `html { background-image: url('/pathCompletionFixtures/about/')` },
				{ label: 'index.html', resultText: `html { background-image: url('/pathCompletionFixtures/index.html')` },
				{ label: 'src/', resultText: `html { background-image: url('/pathCompletionFixtures/src/')` }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`html { background-image: url("/|")`, {
			items: [
				{ label: 'pathCompletionFixtures/', resultText: `html { background-image: url("/pathCompletionFixtures/")` }
			]
		}, undefined, testUri, workspaceFolderUri);
	});

	test('CSS url() Path Completion - Unquoted url', async function () {
		const testUri = URI.file(path.resolve(testFixturesPath, 'pathCompletionFixtures/about/about.css')).toString(true);
		const workspaceFolderUri = URI.file(path.resolve('testFixturesPath')).toString(true);

		await testCompletionFor('html { background-image: url(./|)', {
			items: [
				{ label: 'about.html', resultText: 'html { background-image: url(./about.html)' }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor('html { background-image: url(./a|)', {
			items: [
				{ label: 'about.html', resultText: 'html { background-image: url(./about.html)' }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor('html { background-image: url(../|src/)', {
			items: [
				{ label: 'about/', resultText: 'html { background-image: url(../about/)' }
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor('html { background-image: url(../s|rc/)', {
			items: [
				{ label: 'about/', resultText: 'html { background-image: url(../about/)' }
			]
		}, undefined, testUri, workspaceFolderUri);
	});

	test('CSS @import Path completion', async function () {
		const testUri = URI.file(path.resolve(testFixturesPath, 'pathCompletionFixtures/about/about.css')).toString(true);
		const workspaceFolderUri = URI.file(path.resolve(testFixturesPath)).toString(true);

		await testCompletionFor(`@import './|'`, {
			items: [
				{ label: 'about.html', resultText: `@import './about.html'` },
			]
		}, undefined, testUri, workspaceFolderUri);

		await testCompletionFor(`@import '../|'`, {
			items: [
				{ label: 'about/', resultText: `@import '../about/'` },
				{ label: 'scss/', resultText: `@import '../scss/'` },
				{ label: 'index.html', resultText: `@import '../index.html'` },
				{ label: 'src/', resultText: `@import '../src/'` }
			]
		}, undefined, testUri, workspaceFolderUri);
	});

	test('Completion should ignore files/folders starting with dot', async function () {
		const testUri = URI.file(path.resolve(testFixturesPath, 'pathCompletionFixtures/about/about.css')).toString(true);
		const workspaceFolderUri = URI.file(path.resolve(testFixturesPath)).toString(true);

		await testCompletionFor('html { background-image: url("../|")', {
			count: 4
		}, undefined, testUri, workspaceFolderUri);

	});

	test('@scope selector completion', async function () {
		await testCompletionFor(`@scope (|) {`, {
			items: [
				{ label: 'html', resultText: '@scope (html) {' },
				{ label: ':has', resultText: '@scope (:has) {' }
			]
		});

		await testCompletionFor(`@scope to (|) {`, {
			items: [
				{ label: 'html', resultText: '@scope to (html) {' },
				{ label: ':has', resultText: '@scope to (:has) {' }
			]
		});
	})

	test('no completions in comments', async function () {
		await testCompletionFor('/* foo:| */', { count: 0 });
		await testCompletionFor('.foo { /* colo| */ }', { count: 0 });
		await testCompletionFor('.foo { color: /* re| */ red }', { count: 0 });
		await testCompletionFor('/* multi\n * line foo:|\n */', { count: 0 });
		await testCompletionFor('/* never closed foo:|', { count: 0 });
		await testCompletionFor('/*/|', { count: 0 }); // `/*/` ends with `*/` but is not closed
		await testCompletionFor('.foo { }\n/* @med| */', { count: 0 });
	});

	test('completions next to comments', async function () {
		await testCompletionFor('|/* foo */', { items: [{ label: '@media' }] });
		await testCompletionFor('/* foo */ a:|', { items: [{ label: ':hover' }] });
		await testCompletionFor('.foo { /* c */ colo| }', { items: [{ label: 'color' }] });
		await testCompletionFor('.foo { color: red /* c */; }\n.bar { colo| }', { items: [{ label: 'color' }] });
	});

	test('@media at rule completion', async function () {
		await testCompletionFor(`@media (|) {`, {
			items: [
				{ label: 'prefers-color-scheme', resultText: '@media (prefers-color-scheme: ) {' },
				{ label: 'hover', resultText: '@media (hover: ) {' },
				{ label: 'color', resultText: '@media (color) {' },
			]
		});

		await testCompletionFor(`@media (prefers-color-scheme: |) {`, {
			items: [
				{ label: 'light', resultText: '@media (prefers-color-scheme: light) {' },
				{ label: 'dark', resultText: '@media (prefers-color-scheme: dark) {' }
			]
		});
	})

});

function newRange(start: number, end: number) {
	return Range.create(Position.create(0, start), Position.create(0, end));
}
