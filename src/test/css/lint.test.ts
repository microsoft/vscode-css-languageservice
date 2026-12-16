/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

import { suite, test } from 'node:test';
import * as assert from 'node:assert';
import { Node, IRule, Level } from '../../parser/cssNodes.js';
import { Parser } from '../../parser/cssParser.js';
import { LintVisitor } from '../../services/lint.js';
import { Rule, Rules, LintConfigurationSettings } from '../../services/lintRules.js';
import { TextDocument } from '../../cssLanguageTypes.js';
import { getCSSLanguageService } from '../../cssLanguageService.js';
import { SCSSParser } from '../../parser/scssParser.js';
import { LESSParser } from '../../parser/lessParser.js';
import { CSSDataManager } from '../../languageFacts/dataManager.js';
import { assertEntries } from '../testUtil/lint.js';

const cssDataManager = new CSSDataManager({ useDefaultDataProvider: true });

const parsers = [new Parser(), new LESSParser(), new SCSSParser()];

function assertStyleSheet(input: string, ...rules: Rule[]): void {
	for (const p of parsers) {
		const document = TextDocument.create('test://test/test.css', 'css', 0, input);
		const node = p.parseStylesheet(document);

		assertEntries(node, document, rules);
	}
}

function assertRuleSet(input: string, ...rules: Rule[]): void {
	assertRuleSet2(input, rules);
}

function assertRuleSet2(input: string, rules: Rule[], messages?: string[], settings?: LintConfigurationSettings): void {
	for (const p of parsers) {
		const document = TextDocument.create('test://test/test.css', 'css', 0, input);
		const node = p.internalParse(input, p._parseRuleset)!;
		assertEntries(node, document, rules, messages, settings);
	}
}


function assertFontFace(input: string, ...rules: Rule[]): void {
	for (const p of parsers) {
		const document = TextDocument.create('test://test/test.css', 'css', 0, input);
		const node = p.internalParse(input, p._parseFontFace)!;
		assertEntries(node, document, rules);
	}
}

suite('CSS - Lint', () => {

	test('universal selector, empty rule', function () {
		assertRuleSet('* { color: perty }', Rules.UniversalSelector);
		assertRuleSet('*, div { color: perty }', Rules.UniversalSelector);
		assertRuleSet('div, * { color: perty }', Rules.UniversalSelector);
		assertRuleSet('div > * { color: perty }', Rules.UniversalSelector);
		assertRuleSet('div + * { color: perty }', Rules.UniversalSelector);
	});

	test('empty ruleset', function () {
		assertRuleSet('selector {}', Rules.EmptyRuleSet);
	});

	test('properies ignored due to inline ', function () {
		assertRuleSet('selector { display: inline; float: right; }', Rules.AvoidFloat);
		assertRuleSet('selector { display: inline; float: none; }', Rules.AvoidFloat);
		assertRuleSet('selector { display: inline-block; float: right; }', Rules.PropertyIgnoredDueToDisplay, Rules.AvoidFloat);
		assertRuleSet('selector { display: inline-block; float: none; }', Rules.AvoidFloat);
		assertRuleSet('selector { display: block; vertical-align: center; }', Rules.PropertyIgnoredDueToDisplay);
		assertRuleSet('selector { display: inline-block; float: none !important; }', Rules.AvoidFloat, Rules.AvoidImportant);
	});

	test('avoid !important', function () {
		assertRuleSet('selector { display: inline !important; }', Rules.AvoidImportant);
	});

	test('avoid float', function () {
		assertRuleSet('selector { float: right; }', Rules.AvoidFloat);
	});

	test('avoid id selectors', function () {
		assertRuleSet('#selector {  display: inline; }', Rules.AvoidIdSelector);
	});

	test('zero with unit', function () {
		assertRuleSet('selector { width: 0px }', Rules.ZeroWithUnit);
		assertRuleSet('selector { width: 0Px }', Rules.ZeroWithUnit);
		assertRuleSet('selector { line-height: 0EM }', Rules.ZeroWithUnit);
		assertRuleSet('selector { line-height: 0pc }', Rules.ZeroWithUnit);
		assertRuleSet('selector { outline: black 0em solid; }', Rules.ZeroWithUnit);
		assertRuleSet('selector { grid-template-columns: 40px 50px auto 0px 40px; }', Rules.ZeroWithUnit);
		assertRuleSet('selector { min-height: 0% }');
		assertRuleSet('selector { top: calc(0px - 10vw); }'); // issue 46997
	});

	test('duplicate declarations', function () {
		assertRuleSet('selector { color: perty; color: perty }', Rules.DuplicateDeclarations, Rules.DuplicateDeclarations);
		assertRuleSet('selector { color: -o-perty; color: perty }');
		// more than two duplicates: each declaration is flagged once, not once per other duplicate
		assertRuleSet('selector { color: a; color: b; color: c }', Rules.DuplicateDeclarations, Rules.DuplicateDeclarations, Rules.DuplicateDeclarations);
		// case is folded before comparing property names
		assertRuleSet('selector { Color: red; color: blue }', Rules.DuplicateDeclarations, Rules.DuplicateDeclarations);
		// background is exempt (progressive enhancement with multiple background images/gradients)
		assertRuleSet('selector { background: red; background: blue }');
		// a value starting with `-` opts a declaration out, e.g. a vendor-prefixed fallback value
		assertRuleSet('selector { margin: -1px; margin: 2px }');
		// repeated vendor-prefixed property name (also unknown, hence the extra rule)
		assertRuleSet('selector { -xxx-perty: a; -xxx-perty: b; -xxx-perty: c }', Rules.DuplicateDeclarations, Rules.DuplicateDeclarations, Rules.DuplicateDeclarations, Rules.UnknownVendorSpecificProperty, Rules.UnknownVendorSpecificProperty, Rules.UnknownVendorSpecificProperty);
		// custom properties, with a trailing semicolon
		assertRuleSet('selector { --foo: 1; --foo: 2; }', Rules.DuplicateDeclarations, Rules.DuplicateDeclarations);
		// a nested rule's declarations don't count toward the outer ruleset's duplicates
		assertRuleSet('selector { color: red; nested { color: blue } color: green }', Rules.DuplicateDeclarations, Rules.DuplicateDeclarations);
		// validProperties exempts a property from the duplicate check
		assertRuleSet2('selector { foo: a; foo: b; foo: c }', [], undefined, new LintConfigurationSettings({ validProperties: ['foo'] }));

		// many duplicates of the same property still report exactly one marker per declaration
		const manyDuplicatesCount = 5000;
		const manyDuplicates = Array.from({ length: manyDuplicatesCount }, (_, i) => `color: rgb(${i}, 0, 0);`).join(' ');
		assertRuleSet2(`selector { ${manyDuplicates} }`, Array(manyDuplicatesCount).fill(Rules.DuplicateDeclarations));
	});

	test('unknown properties', function () {
		assertRuleSet('selector { -ms-property: "rest is missing" }', Rules.UnknownVendorSpecificProperty);
		assertRuleSet('selector { -moz-box-shadow: "rest is missing" }', Rules.UnknownVendorSpecificProperty, Rules.IncludeStandardPropertyWhenUsingVendorPrefix);
		assertRuleSet('selector { box-shadow: none }'); // no error
		assertRuleSet('selector { box-property: "rest is missing" }', Rules.UnknownProperty);
		assertRuleSet(':export { prop: "some" }'); // no error for properties inside :export
		assertRuleSet(':import("something.scss") { __customProperty: customProperty; }'); // no error for properties inside :import
		assertRuleSet2('selector { foo: "some"; bar: 0px }', [], undefined, new LintConfigurationSettings({ validProperties: ['foo', 'bar'] }));
		assertRuleSet2('selector { foo: "some"; }', [], undefined, new LintConfigurationSettings({ validProperties: ['foo', null] }));
		assertRuleSet2('selector { bar: "some"; }', [Rules.UnknownProperty], undefined, new LintConfigurationSettings({ validProperties: ['foo'] }));
		assertRuleSet2('selector { Box-Property: "rest is missing" }', [Rules.UnknownProperty], ["Unknown property: 'Box-Property'"]);
	});

	test('box model', function () {
		// border shorthand, zero values
		assertRuleSet('.mybox { height: 100px;         border: initial;           }');
		assertRuleSet('.mybox { height: 100px;         border: unset;             }');
		assertRuleSet('.mybox { height: 100px;         border: none;              }');
		assertRuleSet('.mybox { height: 100px;         border: hidden;            }');
		assertRuleSet('.mybox { height: 100px;         border: 0;                 }');
		assertRuleSet('.mybox { height: 100px;         border: 0 solid;           }');
		assertRuleSet('.mybox { height: 100px;         border: 1px none;          }');
		assertRuleSet('.mybox { height: 100px;         border: 0 solid #ccc;      }');
		// order doesn't matter
		assertRuleSet('.mybox { border: initial;       height: 100px;             }');
		assertRuleSet('.mybox { border: 0;             height: 100px;             }');

		// border shorthand, non-zero values
		assertRuleSet('.mybox { height: 100px;         border: 1px;               }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { height: 100px;         border: 1px solid;         }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { width: 100px;          border: 1px;               }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		// order doesn't matter
		assertRuleSet('.mybox { border: 1px;           height: 100px;             }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { border: 1px solid;     height: 100px;             }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);

		// border-top shorthand, zero values
		assertRuleSet('.mybox { height: 100px;         border-top: initial;       }');
		assertRuleSet('.mybox { height: 100px;         border-top: none;          }');
		assertRuleSet('.mybox { height: 100px;         border-top: 0;             }');
		assertRuleSet('.mybox { height: 100px;         border-top: 0 solid;       }');
		assertRuleSet('.mybox { width: 100px;          border-top: 1px;           }');
		assertRuleSet('.mybox { width: 100px;          border-top: 1px solid;     }');

		// border-top shorthand, non-zero values
		assertRuleSet('.mybox { height: 100px;         border-top: 1px;           }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize); // shorthand | single value | 1px
		assertRuleSet('.mybox { height: 100px;         border-top: 1px solid;     }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize); // shorthand |

		// border-width shorthand, zero values
		assertRuleSet('.mybox { height: 100px;         border-width: 0;           }');
		assertRuleSet('.mybox { height: 100px;         border-width: 0 0;         }');
		assertRuleSet('.mybox { height: 100px;         border-width: 0 0 0;       }');
		assertRuleSet('.mybox { height: 100px;         border-width: 0 0 0 0;     }');
		assertRuleSet('.mybox { height: 100px;         border-width: 0 1px;       }');
		assertRuleSet('.mybox { height: 100px;         border-width: 0 1px 0 1px; }');
		assertRuleSet('.mybox { width: 100px;          border-width: 1px 0;       }');
		assertRuleSet('.mybox { width: 100px;          border-width: 1px 0 1px 0; }');

		// border-width shorthand, non-zero values
		assertRuleSet('.mybox { height: 100px;         border-width: 1px;         }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { height: 100px;         border-width: 0 0 1px;     }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { width: 100px;          border-width: 0 1px;       }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { width: 100px;          border-width: 0 0 0 1px;   }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);

		// border-style shorthand, zero values
		assertRuleSet('.mybox { height: 100px;         border-style: unset;       }');
		assertRuleSet('.mybox { height: 100px;         border-style: initial;     }');
		assertRuleSet('.mybox { height: 100px;         border-style: none;        }');
		assertRuleSet('.mybox { height: 100px;         border-style: hidden;      }');

		// border-style shorthand, non-zero values
		assertRuleSet('.mybox { height: 100px;         border-style: solid;       }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { height: 100px;         border-style: dashed;      }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);

		// border-top-width property, zero values
		assertRuleSet('.mybox { height: 100px;         border-top-width: 0;       }');
		assertRuleSet('.mybox { width: 100px;          border-top-width: 1px;     }');

		// border-top-width property, non-zero values
		assertRuleSet('.mybox { height: 100px;         border-top-width: 1px;     }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);

		// border-top-style property, zero values
		assertRuleSet('.mybox { height: 100px;         border-top-style: unset;   }');
		assertRuleSet('.mybox { width: 100px;          border-top-style: solid;   }');

		// border-top-style property, non-zero values
		assertRuleSet('.mybox { height: 100px;         border-top-style: solid;   }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);

		// padding shorthand, zero values
		assertRuleSet('.mybox { height: 100px;         padding: initial;          }');
		assertRuleSet('.mybox { height: 100px;         padding: unset;            }');
		assertRuleSet('.mybox { height: 100px;         padding: 0;                }');
		assertRuleSet('.mybox { height: 100px;         padding: 0 0;              }');
		assertRuleSet('.mybox { height: 100px;         padding: 0 0 0;            }');
		assertRuleSet('.mybox { height: 100px;         padding: 0 0 0 0;          }');
		assertRuleSet('.mybox { height: 100px;         padding: 0 1px;            }');
		assertRuleSet('.mybox { height: 100px;         padding: 0 1px 0 1px;      }');
		assertRuleSet('.mybox { width: 100px;          padding: 1px 0;            }');
		assertRuleSet('.mybox { width: 100px;          padding: 1px 0 1px;        }');

		// padding shorthand, non-zero values
		assertRuleSet('.mybox { height: 100px;         padding: 1px;              }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { height: 100px;         padding: 1px 0;            }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
		assertRuleSet('.mybox { height: 100px;         padding: 0 0 1px;          }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);

		// box-sizing supress errors
		assertRuleSet('.mybox { height: 100px;         border: 1px;               box-sizing: border-box; }');

		// property be overriden
		assertRuleSet('.mybox { height: 100px;         border: 1px;               border-top: 0; border-bottom: 0; }');

		// imcomplete rules
		assertRuleSet('.mybox { padding:; }');
		assertRuleSet('.mybox { border: ');
		assertRuleSet('.mybox { height: 100px;         padding: 1px;              border: }', Rules.BewareOfBoxModelSize, Rules.BewareOfBoxModelSize);
	});

	test('IE hacks', function () {
		// IE star hacks are incompatible with CSS nesting.
		// assertRuleSet('selector { display: inline-block; *display: inline; }', Rules.IEStarHack);
		// assertRuleSet('selector { background: #00f; /* all browsers including Mac IE */ *background: #f00; /* IE 7 and below */ _background: #f60; /* IE 6 and below */  }', Rules.IEStarHack, Rules.IEStarHack);
	});

	test('vendor specific prefixes', function () {
		assertRuleSet('selector { -moz-animation: none }', Rules.AllVendorPrefixes, Rules.IncludeStandardPropertyWhenUsingVendorPrefix);
		assertRuleSet('selector { -moz-transform: none; transform: none }', Rules.AllVendorPrefixes);
		assertRuleSet('selector { transform: none; }');
		assertRuleSet('selector { -moz-transform: none; transform: none; -o-transform: none; -webkit-transform: none; -ms-transform: none; }');
		assertRuleSet('selector { --transform: none; }');
		assertRuleSet('selector { -webkit-appearance: none }', Rules.IncludeStandardPropertyWhenUsingVendorPrefix);
	});

	test('ignore missing standard properties in contexts with vendor specific pseudo-element', function () {
		// (See https://github.com/microsoft/vscode/issues/164350)
		assertRuleSet('input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; }');
		assertRuleSet('input[type="range"]::-webkit-slider-thumb { color: black; & selector { -webkit-appearance: none; } }');
		assertRuleSet('input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; -moz-appearance: none; }', Rules.IncludeStandardPropertyWhenUsingVendorPrefix);
	});

	test('font-face required properties', function () {
		assertFontFace('@font-face {  }', Rules.RequiredPropertiesForFontFace);
		assertFontFace('@font-face { src: url(test.tff) }', Rules.RequiredPropertiesForFontFace);
		assertFontFace('@font-face { font-family: \'name\' }', Rules.RequiredPropertiesForFontFace);
		assertFontFace('@font-face { src: url(test.tff); font-family: \'name\' }'); // no error
	});

	test('keyframes', function () {
		assertStyleSheet('@keyframes foo { }');
		assertStyleSheet('@keyframes foo { } @-moz-keyframes foo { }', Rules.AllVendorPrefixes);
		assertStyleSheet('@-moz-keyframes foo { }', Rules.AllVendorPrefixes, Rules.IncludeStandardPropertyWhenUsingVendorPrefix);
	});

	test('null settings are treated as no settings', function () {
		// Some clients (e.g. Zed, Neovim) send null for settings they don't set
		const ls = getCSSLanguageService();
		const document = TextDocument.create('test://test/test.css', 'css', 0, 'selector { -moz-animation: none }');
		const stylesheet = ls.parseStylesheet(document);
		const expected = ls.doValidation(document, stylesheet).map(d => d.code);
		assert.ok(expected.length > 0);
		for (const settings of [null, { lint: null }, { validate: true, lint: null }]) {
			assert.deepEqual(ls.doValidation(document, stylesheet, settings as any).map(d => d.code), expected);
		}
		ls.configure({ lint: null } as any);
		assert.deepEqual(ls.doValidation(document, stylesheet).map(d => d.code), expected);
	});
});
