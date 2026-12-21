/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { getCSSLanguageService, InsertTextFormat, Range, TextDocument } from '../../cssLanguageService.js';

function suggestion(marked: string, label: string, snippetSupport?: boolean) {
	const service = getCSSLanguageService({
		clientCapabilities: { textDocument: { completion: { completionItem: { snippetSupport } } } }
	});
	const document = TextDocument.create('file:///test.css', 'css', 1, marked.replace('|', ''));
	const position = document.positionAt(marked.indexOf('|'));
	const result = service.doComplete(document, position, service.parseStylesheet(document));
	const item = result.items.find(item => item.label === label);
	assert.ok(item);
	return item;
}

test('plain-text clients can complete a property with an existing value', () => {
	const item = suggestion('a { col|: red; }', 'color', false);
	assert.strictEqual(item.insertTextFormat, InsertTextFormat.PlainText);
	assert.deepStrictEqual(item.textEdit, { range: Range.create(0, 4, 0, 7), newText: 'color' });
});

test('property tab stops and the default format stay intact', () => {
	const item = suggestion('a { col| }', 'color', false);
	assert.strictEqual(item.insertTextFormat, InsertTextFormat.Snippet);
	assert.strictEqual(item.textEdit?.newText, 'color: $0;');
	for (const support of [true, undefined]) {
		assert.strictEqual(suggestion('a { col|: red; }', 'color', support).insertTextFormat, InsertTextFormat.Snippet);
	}
});
