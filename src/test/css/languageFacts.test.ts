/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import {
    colorFrom256RGB,
    colorFromHex,
    colorFromHSL,
    colorFromHWB,
    colorFromLAB,
    colorFromLCH,
    colorFromOKLAB,
    colorFromOKLCH,
    colorFunctions,
    getColorValue,
    getMissingBaselineBrowsers,
    hexDigit,
    hslFromColor,
    hwbFromColor,
    isColorValue,
    labFromColor,
    labFromLCH,
    lchFromColor,
    oklabFromColor,
    RGBtoXYZ,
    xyzFromLAB,
    xyzFromOKLAB,
    XYZtoOKLAB,
    xyzToRGB,
} from '../../languageFacts/facts.js';
import type {
    HSLA,
    HWBA,
    LAB,
    LCH,
    XYZ,
} from '../../languageFacts/facts.js';
import { Parser } from '../../parser/cssParser.js';
import * as nodes from '../../parser/cssNodes.js';
import { TextDocument, Color } from '../../cssLanguageTypes.js';
import { CSSDataManager } from '../../languageFacts/dataManager.js';
import { assertColor, assertColorValue } from '../testUtil/color.js';

function assertColorFromHex(s: string, expected: Color | null) {
	assertColorValue(colorFromHex(s), expected, s);
}

function assertHSLValue(actual: HSLA, expected: HSLA) {
	if (actual && expected) {
		let hDiff = Math.abs(actual.h - expected.h);
		let sDiff = Math.abs((actual.s - expected.s) * 100);
		let lDiff = Math.abs((actual.l - expected.l) * 100);
		let aDiff = Math.abs((actual.a - expected.a) * 100);
		if (hDiff < 1 && sDiff < 1 && lDiff < 1 && aDiff < 1) {
			return;
		}
	}
	assert.deepEqual(actual, expected);
}

function assertHWBValue(actual: HWBA, expected: HWBA) {
	if (actual && expected) {
		let hDiff = Math.abs(actual.h - expected.h);
		let wDiff = Math.abs((actual.w - expected.w) * 100);
		let bDiff = Math.abs((actual.b - expected.b) * 100);
		let aDiff = Math.abs((actual.a - expected.a) * 100);
		if (hDiff < 1 && wDiff < 1 && bDiff < 1 && aDiff < 1) {
			return;
		}
	}
	assert.deepEqual(actual, expected);
}

function assertXYZValue(actual: XYZ, expected: XYZ) {
	if (actual && expected) {
		const xDiff = Math.abs(actual.x - expected.x);
		const yDiff = Math.abs(actual.y - expected.y);
		const zDiff = Math.abs(actual.z - expected.z);
		const aDiff = Math.abs((actual.alpha - expected.alpha) * 100);
		if (xDiff < 1 && yDiff < 1 && zDiff < 1 && aDiff < 1) {
			return;
		}
	}
	assert.deepEqual(actual, expected);
}

function assertLABValue(actual: LAB, expected: LAB) {
	if (actual && expected) {
		const lDiff = Math.abs(actual.l - expected.l);
		const aDiff = Math.abs(actual.a - expected.a);
		const bDiff = Math.abs(actual.b - expected.b);
		let alphaDiff = 0;
		if (actual.alpha && expected.alpha) {
			alphaDiff = Math.abs((actual.alpha - expected.alpha) * 100);
		}
		if (lDiff < 1 && aDiff < 1 && bDiff < 1 && alphaDiff < 1) {
			return;
		}
	}
	assert.deepEqual(actual, expected);
}

function assertLCHValue(actual: LCH, expected: LCH) {
	if (actual && expected) {
		const lDiff = Math.abs(actual.l - expected.l);
		const cDiff = Math.abs(actual.c - expected.c);
		const hDiff = Math.abs(actual.h - expected.h);
		let alphaDiff = 0;
		if (actual.alpha && expected.alpha) {
			alphaDiff = Math.abs((actual.alpha - expected.alpha) * 100);
		}
		if (lDiff < 1 && cDiff < 1 && hDiff < 1 && alphaDiff < 1) {
			return;
		}
	}
	assert.deepEqual(actual, expected);
}
suite('CSS - Language Facts', () => {

	const cssDataManager = new CSSDataManager({ useDefaultDataProvider: true });

	test('properties', function () {
		let textDecorationColor = cssDataManager.getProperty('text-decoration-color');
		if (!textDecorationColor) {
			assert.ok(textDecorationColor);
			return;
		}
		assert.equal(textDecorationColor.name, 'text-decoration-color');

		assert.ok(textDecorationColor.baseline!.status! === 'high');
		assert.ok(textDecorationColor.browsers!.indexOf("E79") !== -1);
		assert.ok(textDecorationColor.browsers!.indexOf("FF36") !== -1);
		assert.ok(textDecorationColor.browsers!.indexOf("C57") !== -1);
		assert.ok(textDecorationColor.browsers!.indexOf("S12.1") !== -1);
		assert.ok(textDecorationColor.browsers!.indexOf("O44") !== -1);

		assert.equal(getMissingBaselineBrowsers(textDecorationColor.browsers!), '');

		let r = textDecorationColor.restrictions;

		assert.equal(r!.length, 1);
		assert.equal(r![0], 'color');
	});

	test('color functions have unique labels', function () {
		// Every entry is pushed into the completion list as-is, so a repeated label
		// means the same proposal shows up twice for every color property.
		const seen = new Set<string>();
		for (const colorFunction of colorFunctions) {
			assert.ok(!seen.has(colorFunction.label), `duplicate color function label: ${colorFunction.label}`);
			seen.add(colorFunction.label);
		}
	});

	test('is color', function () {
		const parser = new Parser();
		assertColor(parser, '#main { color: red }', 'red', colorFrom256RGB(0xFF, 0, 0));
		assertColor(parser, '#main { color: slateblue }', 'slateblue', colorFrom256RGB(106, 90, 205));
		assertColor(parser, '#main { color: mediumpurple }', 'mediumpurple', colorFrom256RGB(147, 112, 219));
		assertColor(parser, '#main { color: palevioletred }', 'palevioletred', colorFrom256RGB(219, 112, 147));
		assertColor(parser, '#main { color: #231 }', '#231', colorFrom256RGB(0x22, 0x33, 0x11));
		assertColor(parser, '#main { red: 1 }', 'red', null);
		assertColor(parser, '#red { foo: 1 }', 'red', null);
		assertColor(parser, '#main { color: #1836f6 }', '1836f6', colorFrom256RGB(0x18, 0x36, 0xf6));
		assertColor(parser, '#main { color: #0F0E024E }', '0F0E024E', colorFrom256RGB(0x0f, 0x0e, 0x02, 0x4e / 0xff));
		assertColor(parser, '#main { color: rgb(34, 89, 234) }', 'rgb', colorFrom256RGB(34, 89, 234));
		assertColor(parser, '#main { color: rgb(100%, 34%, 10%, 50%) }', 'rgb', colorFrom256RGB(255, 255 * 0.34, 255 * 0.1, 0.5));
		assertColor(parser, '#main { color: rgba(+78, 40.6, 99%, 1% ) }', 'rgb', colorFrom256RGB(78, 40.6, 255 * 0.99, 0.01));
		assertColor(parser, '#main { color: hsl(120deg, 100%, 50%) }', 'hsl', colorFrom256RGB(0, 255, 0));
		assertColor(parser, '#main { color: hsl(180,100%,25%, 0.33) }', 'hsl', colorFrom256RGB(0, 0.5 * 255, 0.5 * 255, 0.33));
		assertColor(parser, '#main { color: hsl(30,20%,30%, 0) }', 'hsl', colorFrom256RGB(92, 77, 61, 0));
		assertColor(parser, '#main { color: hsla(38deg,89%,89%, 0) }', 'hsl', colorFrom256RGB(252, 234, 202, 0));
		assertColor(parser, '#main { color: hsl(0.5turn, 100%, 50%) }', 'hsl', colorFrom256RGB(0, 255, 255, 1));
		assertColor(parser, '#main { color: hsl(1.5turn, 100%, 50%) }', 'hsl', colorFrom256RGB(0, 255, 255, 1));
		assertColor(parser, '#main { color: hsl(200grad, 100%, 50%) }', 'hsl', colorFrom256RGB(0, 255, 255, 1));
		assertColor(parser, '#main { color: hsl(3.14159rad, 100%, 50%) }', 'hsl', colorFrom256RGB(0, 255, 255, 1));
		assertColor(parser, '#main { color: hsl(0.13turn, 97%, 32%) }', 'hsl', colorFrom256RGB(161, 126, 2, 1));
		assertColor(parser, '#main { color: hsl(124grad, 71%, 45%) }', 'hsl', colorFrom256RGB(56, 196, 33, 1));
		assertColor(parser, '#main { color: hsl(2.35112rad, 76%, 63%) }', 'hsl', colorFrom256RGB(89, 232, 124, 1));
		assertColor(parser, '#main { color: rgba(0.7) }', 'rgba', null, true);
		assertColor(parser, '[green] {}', 'green', null);
		assertColor(parser, '[data-color=green] {}', 'green', null);
		assertColor(parser, '#main { color: rgb(34 89 234) }', 'rgb', colorFrom256RGB(34, 89, 234));
		assertColor(parser, '#main { color: rgb(34 89 234 / 0.5) }', 'rgb', colorFrom256RGB(34, 89, 234, 0.5));
		assertColor(parser, '#main { color: rgb(34 89 234 / 100%) }', 'rgb', colorFrom256RGB(34, 89, 234));
		assertColor(parser, '#main { color: hsla(240 100% 50% / .05) }', 'hsl', colorFrom256RGB(0, 0, 255, 0.05));
		assertColor(parser, '#main { color: hwb(120 0% 0% / .05) }', 'hwb', colorFrom256RGB(0, 255, 0, 0.05));
		assertColor(parser, '#main { color: hwb(36 33% 35%) }', 'hwb', colorFrom256RGB(166, 133, 84));
		assertColor(parser, '#main { color: lab(90 100 100) }', 'lab', colorFrom256RGB(255, 111, 11));
		assertColor(parser, '#main { color: lab(90% 50 -50) }', 'lab', colorFrom256RGB(255, 191, 255));
		assertColor(parser, '#main { color: lab(46.41 39.24 33.51) }', 'lab', colorFrom256RGB(176, 79, 56));
		assertColor(parser, '#main { color: lab(46.41 -39.24 33.51) }', 'lab', colorFrom256RGB(40, 126, 48));
		assertColor(parser, '#main { color: lch(46.41, 51.60, 139.50) }', 'lch', colorFrom256RGB(40, 126, 48));
		assertColor(parser, '#main { color: oklab(62.8% 56.25% 31.5%) }', 'oklab', colorFrom256RGB(255, 0, 0));
		assertColor(parser, '#main { color: oklab(62.796% 0.22486 0.12585) }', 'oklab', colorFrom256RGB(255, 0, 0));
		assertColor(parser, '#main { color: oklab(.53376 .13032 -.21371) }', 'oklab', colorFrom256RGB(138, 43, 226));
		assertColor(parser, '#main { color: oklch(62.7955% 0.257683 29.2339) }', 'oklch', colorFrom256RGB(255, 0, 0));
		assertColor(parser, '#main { color: oklch(0.70167 0.32249 328.36deg) }', 'oklch', colorFrom256RGB(255, 0, 255));
		assertColor(parser, '#main { color: oklch(.8241 26.5225% 0.84891) }', 'oklch', colorFrom256RGB(255, 168, 193));
		assertColor(parser, '#main { color: oklch(0% 0 none) }', 'oklch', colorFrom256RGB(0, 0, 0));
		// expected values from colorjs.io, clipped to the sRGB gamut
		assertColor(parser, '#main { color: color(srgb 1 0 0) }', 'color(', colorFrom256RGB(255, 0, 0));
		assertColor(parser, '#main { color: color(srgb 50% 25% 75% / 0.5) }', 'color(', colorFrom256RGB(127.5, 63.75, 191.25, 0.5));
		assertColor(parser, '#main { color: color(srgb-linear 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(123.55, 169.62, 203.42));
		assertColor(parser, '#main { color: color(display-p3 1 0.5 0) }', 'color(', colorFrom256RGB(255, 117.95, 0));
		assertColor(parser, '#main { color: color(display-p3 0.3 none 0.6 / 40%) }', 'color(', colorFrom256RGB(84.49, 0, 159.35, 0.4));
		assertColor(parser, '#main { color: color(a98-rgb 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(0, 102.16, 156.2));
		assertColor(parser, '#main { color: color(prophoto-rgb 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(0, 129.92, 175.85));
		assertColor(parser, '#main { color: color(rec2020 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(0, 97.4, 152.61));
		assertColor(parser, '#main { color: color(xyz 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(0, 200.6, 197.84));
		assertColor(parser, '#main { color: color(xyz-d65 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(0, 200.6, 197.84));
		assertColor(parser, '#main { color: color(xyz-d50 0.2 0.4 0.6) }', 'color(', colorFrom256RGB(0, 202.03, 226.72));
		assertColor(parser, '#main { color: color(foo 1 0 0) }', 'color(', null, true);
		assertColor(parser, '#main { color: color(display-p3 1 0) }', 'color(', null, true);
		assertColor(parser, '#main { color: color(display-p3 1 0 / 0.5) }', 'color(', null, true);
		assertColor(parser, '#main { color: color(display-p3 1 0 0 0) }', 'color(', null, true);
	});

	test('hexDigit', function () {
		const input1 = "0123456789ABCDEF", input2 = "0123456789abcdef";
		for (let i = 0; i < input1.length; i++) {
			assert.equal(hexDigit(input1.charCodeAt(i)), i, input1.charAt(i));
			assert.equal(hexDigit(input2.charCodeAt(i)), i, input2.charAt(i));
		}
	});

	test('colorFromHex', function () {
		assertColorFromHex('#000', colorFrom256RGB(0x00, 0x00, 0x00));
		assertColorFromHex('#fff', colorFrom256RGB(0xff, 0xff, 0xff));
		assertColorFromHex('#15a', colorFrom256RGB(0x11, 0x55, 0xaa));
		assertColorFromHex('#09f', colorFrom256RGB(0x00, 0x99, 0xff));
		assertColorFromHex('#ABC', colorFrom256RGB(0xaa, 0xbb, 0xcc));
		assertColorFromHex('#DEF', colorFrom256RGB(0xdd, 0xee, 0xff));
		assertColorFromHex('#96af', colorFrom256RGB(0x99, 0x66, 0xaa, 1));
		assertColorFromHex('#90AF', colorFrom256RGB(0x99, 0x00, 0xaa, 1));
		assertColorFromHex('#96a3', colorFrom256RGB(0x99, 0x66, 0xaa, 0x33 / 255));
		assertColorFromHex('#132435', colorFrom256RGB(0x13, 0x24, 0x35));
		assertColorFromHex('#cafebabe', colorFrom256RGB(0xca, 0xfe, 0xba, 0xbe / 255));
		assertColorFromHex('123', null);
		assertColorFromHex('#12Y', colorFrom256RGB(0x11, 0x22, 0x00));
	});

	test('hslFromColor', function () {
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 0, 0, 0)), { h: 0, s: 0, l: 0, a: 0 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 0, 0, 1)), { h: 0, s: 0, l: 0, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(255, 255, 255, 1)), { h: 0, s: 0, l: 1, a: 1 });

		assertHSLValue(hslFromColor(colorFrom256RGB(255, 0, 0, 1)), { h: 0, s: 1, l: 0.5, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 255, 0, 1)), { h: 120, s: 1, l: 0.5, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 0, 255, 1)), { h: 240, s: 1, l: 0.5, a: 1 });

		assertHSLValue(hslFromColor(colorFrom256RGB(255, 255, 0, 1)), { h: 60, s: 1, l: 0.5, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 255, 255, 1)), { h: 180, s: 1, l: 0.5, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(255, 0, 255, 1)), { h: 300, s: 1, l: 0.5, a: 1 });

		assertHSLValue(hslFromColor(colorFrom256RGB(192, 192, 192, 1)), { h: 0, s: 0, l: 0.753, a: 1 });

		assertHSLValue(hslFromColor(colorFrom256RGB(128, 128, 128, 1)), { h: 0, s: 0, l: 0.502, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(128, 0, 0, 1)), { h: 0, s: 1, l: 0.251, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(128, 128, 0, 1)), { h: 60, s: 1, l: 0.251, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 128, 0, 1)), { h: 120, s: 1, l: 0.251, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(128, 0, 128, 1)), { h: 300, s: 1, l: 0.251, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 128, 128, 1)), { h: 180, s: 1, l: 0.251, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 0, 128, 1)), { h: 240, s: 1, l: 0.251, a: 1 });

		// some random colors, validating against https://www.w3docs.com/tools/color-rgb
		assertHSLValue(hslFromColor(colorFrom256RGB(0, 195, 255)), { h: 194, s: 1, l: 0.5, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(40, 50, 60)), { h: 210, s: 0.2, l: 0.2, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(40, 255, 60)), { h: 126, s: 1.0, l: 0.58, a: 1 });
		assertHSLValue(hslFromColor(colorFrom256RGB(231, 135, 19)), { h: 33, s: 0.85, l: 0.49, a: 1 });
	});

	test('hwbFromColor', function () {
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 0, 0, 0)), { h: 0, w: 0, b: 1, a: 0 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 0, 0, 1)), { h: 0, w: 0, b: 1, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(255, 255, 255, 1)), { h: 0, w: 1, b: 0, a: 1 });

		assertHWBValue(hwbFromColor(colorFrom256RGB(255, 0, 0, 1)), { h: 0, w: 0, b: 0, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 255, 0, 1)), { h: 120, w: 0, b: 0, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 0, 255, 1)), { h: 240, w: 0, b: 0, a: 1 });

		assertHWBValue(hwbFromColor(colorFrom256RGB(255, 255, 0, 1)), { h: 60, w: 0, b: 0, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 255, 255, 1)), { h: 180, w: 0, b: 0, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(255, 0, 255, 1)), { h: 300, w: 0, b: 0, a: 1 });

		assertHWBValue(hwbFromColor(colorFrom256RGB(192, 192, 192, 1)), { h: 0, w: 0.752, b: 0.247, a: 1 });

		assertHWBValue(hwbFromColor(colorFrom256RGB(128, 128, 128, 1)), { h: 0, w: 0.5, b: 0.5, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(128, 0, 0, 1)), { h: 0, w: 0, b: 0.5, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(128, 128, 0, 1)), { h: 60, w: 0, b: 0.5, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 128, 0, 1)), { h: 120, w: 0, b: 0.5, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(128, 0, 128, 1)), { h: 300, w: 0, b: 0.5, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 128, 128, 1)), { h: 180, w: 0, b: 0.5, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 0, 128, 1)), { h: 240, w: 0, b: 0.5, a: 1 });

		// some random colors, validating against https://htmlcolors.com/color-converter
		assertHWBValue(hwbFromColor(colorFrom256RGB(0, 195, 255)), { h: 194, w: 0, b: 0, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(40, 50, 60)), { h: 210, w: 0.16, b: 0.76, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(40, 255, 60)), { h: 126, w: 0.16, b: 0, a: 1 });
		assertHWBValue(hwbFromColor(colorFrom256RGB(231, 135, 19)), { h: 33, w: 0.07, b: 0.09, a: 1 });
	});

	test('hwbToColor', function () {
		// some random numbers verified with https://www.w3docs.com/tools/color-hwb
		assertColorValue(colorFromHWB(0, 0.5, 0.5), colorFrom256RGB(128, 128, 128), 'hwb(0, 50%, 50%)');
		assertColorValue(colorFromHWB(350, 0.09, 0.5), colorFrom256RGB(128, 23, 41), 'hwb(350, 9%, 50%)');
		assertColorValue(colorFromHWB(118, 0.02, 0.01), colorFrom256RGB(13, 253, 5), 'hwb(118, 2%, 1%)');
		assertColorValue(colorFromHWB(120, 0.92, 0.01), colorFrom256RGB(235, 252, 235), 'hwb(120, 92%, 1%)');
	});

	test('hslToColor', function () {
		// some random numbers verified with https://www.w3docs.com/tools/color-hsl
		assertColorValue(colorFromHSL(0, 0, 0.5), colorFrom256RGB(128, 128, 128), 'hsl(0, 0%, 50%)');
		assertColorValue(colorFromHSL(350, 0.7, 0.3), colorFrom256RGB(130, 23, 41), 'hsl(350, 70%, 30%)');
		assertColorValue(colorFromHSL(118, 0.98, 0.5), colorFrom256RGB(11, 252, 3), 'hsl(118, 98%, 50%)');
		assertColorValue(colorFromHSL(120, 0.83, 0.95), colorFrom256RGB(232, 253, 232), 'hsl(120, 83%, 95%)');
	});

	test('xyzFromLAB', function () {
		// CSS Lab to D65 XYZ reference values from Color.js
		assertXYZValue(xyzFromLAB({ l: 46.41, a: -39.24, b: 33.51 }), { x: 8.85, y: 15.55, z: 5.38, alpha: 1 });
		assertXYZValue(xyzFromLAB({ l: 50, a: -50, b: 50 }), { x: 9.25, y: 18.38, z: 3.31, alpha: 1 });
		assertXYZValue(xyzFromLAB({ l: 90, a: 50, b: -50 }), { x: 102.47, y: 76.95, z: 172.7, alpha: 1 });
	});

	test('CSS Lab and LCH previews preserve the sRGB color and alpha', function () {
		// Fixed D50 coordinates for #3366cc, not a round trip through our converter.
		const blue = colorFrom256RGB(51, 102, 204, 0.5);
		assert.deepStrictEqual(colorFromLAB(44.121, 10.9543, -59.0857, 0.5), blue);
		assert.deepStrictEqual(colorFromLCH(44.12, 60.09, 280.5, 0.5), blue);
		assert.deepStrictEqual(labFromColor(blue), { l: 44.12, a: 10.95, b: -59.09, alpha: 0.5 });
		assert.strictEqual(xyzFromLAB({ l: 0, a: 0, b: 0, alpha: 0.5 }).alpha, 0.5);
	});

	test('xyzFromOKLAB', function () {
	    // Verified with https://www.colorspaceconverter.com/converter/oklab-to-xyz
	    assertXYZValue(xyzFromOKLAB({ l: 0.52, a: -0.11, b: 0.08 }), { x: 8.8, y: 15.19, z: 5.24, alpha: 1 });
	    assertXYZValue(xyzFromOKLAB({ l: 0.55, a: -0.14, b: 0.11 }), { x: 9.49, y: 18.2, z: 3.42, alpha: 1 });
	    assertXYZValue(xyzFromOKLAB({ l: 0.86, a: 0.08, b: -0.01 }), { x: 70.1, y: 61.33, z: 71.52, alpha: 1 });
	});

	test('xyzToRGB', function () {
		// verified with https://www.colorspaceconverter.com/converter/xyz-to-rgb
		assertColorValue(xyzToRGB({ x: 9.22, y: 15.58, z: 5.54, alpha: 1 }), { red: 50, green: 125, blue: 50, alpha: 1 }, 'xyz(9.22, 15.58, 5.54)');
		assertColorValue(xyzToRGB({ x: 9.8, y: 18.42, z: 3.53, alpha: 1 }), { red: 35, green: 137, blue: 16, alpha: 1 }, '2');
		assertColorValue(xyzToRGB({ x: 99, y: 76, z: 71, alpha: 1 }), { red: 255, green: 187, blue: 211, alpha: 1 }, '3');

	});

	test('XYZtoOKLAB', function () {
	    // Verified with https://www.colorspaceconverter.com/converter/oklab-to-xyz
	    assertLABValue(XYZtoOKLAB({ x: 8.8, y: 15.19, z: 5.24, alpha: 1 }), { l: 0.52, a: -0.110_09, b: 0.079_98, alpha: 1 });
	    assertLABValue(XYZtoOKLAB({ x: 9.49, y: 18.2, z: 3.42, alpha: 1 }), { l: 0.549_98, a: -0.14, b: 0.109_94, alpha: 1 });
	    assertLABValue(XYZtoOKLAB({ x: 70.1, y: 61.33, z: 71.52, alpha: 1 }), { l: 0.860_01, a: 0.079_99, b: -0.010_11, alpha: 1 });
	});

	test('LABToRGB', function () {
		assertColorValue(colorFromLAB(46.41, -39.24, 33.51), colorFrom256RGB(40, 126, 48), 'lab(46.41, -39.24, 33.51)');
	});

	test('OKLABToRGB', function () {
	    // Verified with https://www.colorspaceconverter.com/converter/oklab-to-rgb
	    assertColorValue(colorFromOKLAB(0.86, 0.08, -0.01), colorFrom256RGB(251.88, 187.65, 213.63), 'oklab(86%, 0.08, -0.01)');
	});

	test('labFromLCH', function () {
		assertLABValue(labFromLCH(46.41, 51.60, 139.50), { l: 46.41, a: -39.24, b: 33.51, alpha: 1 });
	});
	test('LCHtoRGB', function () {
		assertColorValue(colorFromLCH(46.41, 51.60, 139.50), colorFrom256RGB(40, 126, 48), 'lch(46.41, 51.60, 139.50)');
	});

	test('OKLCHtoRGB', function () {
	    // Verified with https://www.colorspaceconverter.com/converter/oklch-to-rgb
	    assertColorValue(colorFromOKLCH(0.52, 0.13, 143.39), colorFrom256RGB(50.32, 123.2, 50.17), 'oklch(52%, .13, 143.39)');
	});

	test('labFromColor', function () {
		assertLABValue(labFromColor(colorFrom256RGB(50, 125, 50)), { l: 46.45, a: -36.29, b: 32.89, alpha: 1 });
	});

	test('oklabFromColor', function () {
	    assertLABValue(oklabFromColor(colorFrom256RGB(50, 125, 50)), { l: 52.488, a: -0.106_65, b: 0.079_16, alpha: 1 });
	});

	test('RGBToXYZ', function () {
		assertXYZValue(RGBtoXYZ(colorFrom256RGB(50, 125, 50)), { x: 9.22, y: 15.58, z: 5.54, alpha: 1 });
	});
	test('RGBToLCH', function () {
		assertLCHValue(lchFromColor(colorFrom256RGB(50, 125, 50)), { l: 46.45, c: 48.98, h: 137.81 });
	});
});
