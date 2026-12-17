/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
'use strict';

import * as nodes from '../parser/cssNodes.js';
import { MarkedString } from '../cssLanguageTypes.js';
import { Scanner } from '../parser/cssScanner.js';
import * as l10n from '@vscode/l10n';
import { CSSDataManager } from '../languageFacts/dataManager.js';
import { Parser } from '../parser/cssParser.js';

// attribute key for the element name; 'name' would clash with [name=x]
export const ELEMENT_NAME = '<>';

export class Element {
	public parent: Element | null = null;
	public children: Element[] | null = null;
	public attributes: { name: string; value: string }[] | null = null;

	public findAttribute(name: string): string | null {
		if (this.attributes) {
			for (const attribute of this.attributes) {
				if (attribute.name === name) {
					return attribute.value;
				}
			}
		}
		return null;
	}

	public addChild(child: Element): void {
		if (child instanceof Element) {
			(<Element>child).parent = this;
		}
		if (!this.children) {
			this.children = [];
		}
		this.children.push(child);
	}

	public append(text: string) {
		if (this.attributes) {
			const last = this.attributes[this.attributes.length - 1];
			last.value = last.value + text;
		}
	}

	public prepend(text: string) {
		if (this.attributes) {
			const first = this.attributes[0];
			first.value = text + first.value;
		}
	}

	public findRoot(): Element {
		let curr: Element = this;
		while (curr.parent && !(curr.parent instanceof RootElement)) {
			curr = curr.parent;
		}
		return curr;
	}

	public removeChild(child: Element): boolean {
		if (this.children) {
			const index = this.children.indexOf(child);
			if (index !== -1) {
				this.children.splice(index, 1);
				return true;
			}
		}
		return false;
	}

	public addAttr(name: string, value: string): void {
		if (!this.attributes) {
			this.attributes = [];
		}
		for (const attribute of this.attributes) {
			if (attribute.name === name) {
				attribute.value += ' ' + value;
				return;
			}
		}
		this.attributes.push({ name, value });
	}

	public clone(cloneChildren: boolean = true): Element {
		if (this instanceof LabelElement) {
			return new LabelElement(this.findAttribute(ELEMENT_NAME)!);
		}
		const elem = new Element();
		if (this.attributes) {
			elem.attributes = [];
			for (const attribute of this.attributes) {
				elem.addAttr(attribute.name, attribute.value);
			}
		}
		if (cloneChildren && this.children) {
			elem.children = [];
			for (let index = 0; index < this.children.length; index++) {
				elem.addChild(this.children[index].clone());
			}
		}
		return elem;
	}

	public cloneWithParent(): Element {
		const clone = this.clone(false);
		const parent = this.parent;
		if (parent) {
			const parentClone = parent instanceof RootElement ? new RootElement() : parent.cloneWithParent();
			// keep the preceding siblings (`a + b`, `a ~ b`) so that a reference to `b` still includes `a`
			for (const sibling of parent.children ?? []) {
				if (sibling === this) {
					break;
				}
				parentClone.addChild(sibling.clone());
			}
			parentClone.addChild(clone);
		}
		return clone;
	}
}

export class RootElement extends Element { }

export class LabelElement extends Element {
	constructor(label: string) {
		super();
		this.addAttr(ELEMENT_NAME, label);
	}
}

class MarkedStringPrinter {
	private result: string[] = [];

	constructor(public quote: string) {
		// empty
	}

	public print(element: Element, selectorContexts?: string[] ): MarkedString[] {
		this.result = [];
		if (element instanceof RootElement) {
			if (element.children) {
				this.doPrint(element.children, 0);
			}
		} else {
			this.doPrint([element], 0);
		}
		let value;
		if (selectorContexts) {
			value = [...selectorContexts, ...this.result].join('\n')
		} else {
			value = this.result.join('\n');
		}
		return [{ language: 'html', value }];
	}

	private doPrint(elements: Element[], indent: number) {
		for (const element of elements) {
			this.doPrintElement(element, indent);
			if (element.children) {
				this.doPrint(element.children, indent + 1);
			}
		}
	}

	private writeLine(level: number, content: string) {
		const indent = new Array(level + 1).join('  ');
		this.result.push(indent + content);
	}

	private doPrintElement(element: Element, indent: number) {
		const name = element.findAttribute(ELEMENT_NAME);

		// special case: a simple label
		if (element instanceof LabelElement || name === '\u2026') {
			this.writeLine(indent, name!);
			return;
		}

		// the real deal
		const content = ['<'];

		// element name
		if (name) {
			content.push(name);
		} else {
			content.push('element');
		}

		// attributes
		if (element.attributes) {
			for (const attr of element.attributes) {
				if (attr.name !== ELEMENT_NAME) {
					content.push(' ');
					content.push(attr.name);
					const value = attr.value;
					if (value) {
						content.push('=');
						content.push(quotes.ensure(value, this.quote));
					}
				}
			}
		}
		content.push('>');

		this.writeLine(indent, content.join(''));
	}
}

namespace quotes {
	export function ensure(value: string, which: string): string {
		return which + remove(value) + which;
	}

	export function remove(value: string): string {
		const match = value.match(/^['"](.*)["']$/);
		if (match) {
			return match[1];
		}
		return value;
	}
}

class Specificity {
	/** Count of identifiers (e.g., `#app`) */
	public id = 0;
	/** Count of attributes (`[type="number"]`), classes (`.container-fluid`), and pseudo-classes (`:hover`) */
	public attr = 0;
	/** Count of tag names (`div`), and pseudo-elements (`::before`) */
	public tag = 0;
}

function compareSpecificity(a: Specificity, b: Specificity): number {
	return (a.id - b.id) || (a.attr - b.attr) || (a.tag - b.tag);
}

export function toElement(node: nodes.SimpleSelector, parentElement?: Element | null): Element {
	let result = new Element();
	for (const child of node.getChildren()) {
		switch (child.type) {
			case nodes.NodeType.SelectorCombinator:
				if (parentElement) {
					const segments = child.getText().split('&');
					if (segments.length === 1) {
						// should not happen
						result.addAttr(ELEMENT_NAME, segments[0]);
						break;
					}
					result = parentElement.cloneWithParent();
					if (segments[0]) {
						const root = result.findRoot();
						root.prepend(segments[0]);
					}
					for (let i = 1; i < segments.length; i++) {
						if (i > 1) {
							const clone = parentElement.cloneWithParent();
							result.addChild(clone.findRoot());
							result = clone;
						}
						result.append(segments[i]);
					}
				}
				break;
			case nodes.NodeType.SelectorPlaceholder:
				if (child.matches('@at-root')) {
					return result;
				}
			// fall through
			case nodes.NodeType.ElementNameSelector:
				const text = child.getText();
				result.addAttr(ELEMENT_NAME, text === '*' ? 'element' : unescape(text));
				break;
			case nodes.NodeType.ClassSelector:
				result.addAttr('class', unescape(child.getText().substring(1)));
				break;
			case nodes.NodeType.IdentifierSelector:
				result.addAttr('id', unescape(child.getText().substring(1)));
				break;
			case nodes.NodeType.MixinDeclaration:
				result.addAttr('class', (<nodes.MixinDeclaration>child).getName());
				break;
			case nodes.NodeType.PseudoSelector:
				// Only unescape the name; scanning the arguments as an unquoted string truncates them.
				const pseudoIdentifier = child.getChild(0);
				const pseudoText = child.getText();
				const identifierEnd = pseudoIdentifier ? pseudoIdentifier.end - child.offset : pseudoText.length;
				result.addAttr(unescape(pseudoText.substring(0, identifierEnd)) + pseudoText.substring(identifierEnd), '');
				break;
			case nodes.NodeType.AttributeSelector:
				const selector = <nodes.AttributeSelector>child;
				const identifier = selector.getIdentifier();
				if (identifier) {
					const expression = selector.getValue();
					const operator = selector.getOperator();
					let value: string;
					if (expression && operator) {
						switch (unescape(operator.getText())) {
							case '|=':
								// excatly or followed by -words
								value = `${quotes.remove(unescape(expression.getText()))}-\u2026`;
								break;
							case '^=':
								// prefix
								value = `${quotes.remove(unescape(expression.getText()))}\u2026`;
								break;
							case '$=':
								// suffix
								value = `\u2026${quotes.remove(unescape(expression.getText()))}`;
								break;
							case '~=':
								// one of a list of words
								value = ` \u2026 ${quotes.remove(unescape(expression.getText()))} \u2026 `;
								break;
							case '*=':
								// substring
								value = `\u2026${quotes.remove(unescape(expression.getText()))}\u2026`;
								break;
							default:
								value = quotes.remove(unescape(expression.getText()));
								break;
						}
					}
					result.addAttr(unescape(identifier.getText()), value!);
				}
				break;
		}
	}
	return result;
}

function unescape(content: string) {
	const scanner = new Scanner();
	scanner.setSource(content);
	const token = scanner.scanUnquotedString();
	if (token) {
		return token.text;
	}
	return content;
}

export class SelectorPrinting {
	constructor(private cssDataManager: CSSDataManager) { }

	public selectorToMarkedString(node: nodes.Selector, selectorContexts?: string[] ): MarkedString[] {
		const root = selectorToElement(node);
		if (root) {
			const markedStrings = new MarkedStringPrinter('"').print(root, selectorContexts);
			markedStrings.push(this.selectorToSpecificityMarkedString(node));
			return markedStrings;
		} else {
			return [];
		}
	}

	public simpleSelectorToMarkedString(node: nodes.SimpleSelector): MarkedString[] {
		const element = toElement(node);
		const markedStrings = new MarkedStringPrinter('"').print(element);
		markedStrings.push(this.selectorToSpecificityMarkedString(node));
		return markedStrings;
	}

	private isPseudoElementIdentifier(text: string): boolean {
		const match = text.match(/^::?([\w-]+)/);

		if (!match) {
			return false;
		}

		return !!this.cssDataManager.getPseudoElement('::' + match[1]);
	}

	private selectorToSpecificityMarkedString(node: nodes.Node): MarkedString {
		const calculateMostSpecificListItem = (childElements: Array<nodes.Node>): Specificity => {
			const specificity = new Specificity();

			let mostSpecificListItem = new Specificity();

			for (const containerElement of childElements) {
				for (const childElement of containerElement.getChildren()) {
					const itemSpecificity = calculateScore(childElement);
					if (itemSpecificity.id > mostSpecificListItem.id) {
						mostSpecificListItem = itemSpecificity;
						continue;
					} else if (itemSpecificity.id < mostSpecificListItem.id) {
						continue;
					}

					if (itemSpecificity.attr > mostSpecificListItem.attr) {
						mostSpecificListItem = itemSpecificity;
						continue;
					} else if (itemSpecificity.attr < mostSpecificListItem.attr) {
						continue;
					}

					if (itemSpecificity.tag > mostSpecificListItem.tag) {
						mostSpecificListItem = itemSpecificity;
						continue;
					}
				}
			}

			specificity.id += mostSpecificListItem.id;
			specificity.attr += mostSpecificListItem.attr;
			specificity.tag += mostSpecificListItem.tag;

			return specificity;
		};

		// the specificity of the nesting selector `&` in the selector that is currently scored
		let nestingSelectorSpecificity = new Specificity();

		//https://www.w3.org/TR/selectors-3/#specificity
		const calculateScore = (node: nodes.Node): Specificity => {
			const specificity = new Specificity();

			elementLoop: for (const element of node.getChildren()) {
				switch (element.type) {
					case nodes.NodeType.SelectorCombinator: {
						// `&`, LESS allows several in one, e.g. `&-&`
						const count = element.getText().split('&').length - 1;
						specificity.id += count * nestingSelectorSpecificity.id;
						specificity.attr += count * nestingSelectorSpecificity.attr;
						specificity.tag += count * nestingSelectorSpecificity.tag;
						continue elementLoop;
					}

					case nodes.NodeType.IdentifierSelector:
						specificity.id++;
						break;

					case nodes.NodeType.ClassSelector:
					case nodes.NodeType.AttributeSelector:
						specificity.attr++;
						break;

					case nodes.NodeType.ElementNameSelector:
						//ignore universal selector
						if (element.matches('*')) {
							break;
						}

						specificity.tag++;
						break;

					case nodes.NodeType.PseudoSelector:
						const text = unescape(element.getText());
						const childElements = element.getChildren();

						if (this.isPseudoElementIdentifier(text)) {
							if (text.match(/^::slotted/i) && childElements.length > 0) {
								// The specificity of ::slotted() is that of a pseudo-element, plus the specificity of its argument.
								// ::slotted() does not allow a selector list as its argument, but this isn't the right place to give feedback on validity.
								// Reporting the most specific child will be correct for correct CSS and will be forgiving in case of mistakes.
								specificity.tag++;

								let mostSpecificListItem = calculateMostSpecificListItem(childElements);

								specificity.id += mostSpecificListItem.id;
								specificity.attr += mostSpecificListItem.attr;
								specificity.tag += mostSpecificListItem.tag;
								continue elementLoop;
							}

							specificity.tag++; // pseudo element
							continue elementLoop;
						}

						// where and child selectors have zero specificity
						if (text.match(/^:where/i)) {
							continue elementLoop;
						}

						// the most specific child selector
						if (text.match(/^:(?:not|has|is)/i) && childElements.length > 0) {
							let mostSpecificListItem = calculateMostSpecificListItem(childElements);

							specificity.id += mostSpecificListItem.id;
							specificity.attr += mostSpecificListItem.attr;
							specificity.tag += mostSpecificListItem.tag;
							continue elementLoop;
						}

						if (text.match(/^:(?:host|host-context)/i) && childElements.length > 0) {
							// The specificity of :host() is that of a pseudo-class, plus the specificity of its argument.
							// The specificity of :host-context() is that of a pseudo-class, plus the specificity of its argument.
							specificity.attr++;

							let mostSpecificListItem = calculateMostSpecificListItem(childElements);

							specificity.id += mostSpecificListItem.id;
							specificity.attr += mostSpecificListItem.attr;
							specificity.tag += mostSpecificListItem.tag;
							continue elementLoop;
						}

						if (text.match(/^:(?:nth-child|nth-last-child)/i) && childElements.length > 0) {
							/* The specificity of the :nth-child(An+B [of S]?) pseudo-class is the specificity of a single pseudo-class plus, if S is specified, the specificity of the most specific complex selector in S */
							// https://www.w3.org/TR/selectors-4/#the-nth-child-pseudo
							specificity.attr++;

							const lastChild = childElements[childElements.length - 1];
							if (childElements.length > 2 && lastChild.type === nodes.NodeType.SelectorList) {
								// e.g :nth-child(-n+3 of li.important)
								let mostSpecificListItem = calculateMostSpecificListItem(lastChild.getChildren());

								specificity.id += mostSpecificListItem.id;
								specificity.attr += mostSpecificListItem.attr;
								specificity.tag += mostSpecificListItem.tag;

								continue elementLoop;
							}

							if (childElements.length < 2) {
								// e.g. an incomplete selector like `:nth-child()`
								continue elementLoop;
							}

							// Edge case: 'n' without integer prefix A, with B integer non-existent, is not regarded as a binary expression token.
							const parser = new Parser();
							const pseudoSelectorText = childElements[1].getText();
							parser.scanner.setSource(pseudoSelectorText);
							const firstToken = parser.scanner.scan();
							const secondToken = parser.scanner.scan();

							if (firstToken.text === 'n' || (firstToken.text === '-n' && secondToken.text === 'of')) {
								const complexSelectorListNodes: nodes.Node[] = [];
								const complexSelectorText = pseudoSelectorText.slice(secondToken.offset + 2);
								const complexSelectorArray = complexSelectorText.split(',');

								for (const selector of complexSelectorArray) {
									const node = parser.internalParse(selector, parser._parseSelector);
									if (node) {
										complexSelectorListNodes.push(node);
									}
								}

								let mostSpecificListItem = calculateMostSpecificListItem(complexSelectorListNodes);

								specificity.id += mostSpecificListItem.id;
								specificity.attr += mostSpecificListItem.attr;
								specificity.tag += mostSpecificListItem.tag;
								continue elementLoop;
							}

							continue elementLoop;
						}

						specificity.attr++; //pseudo class
						continue elementLoop;
				}

				if (element.getChildren().length > 0) {
					const itemSpecificity = calculateScore(element);
					specificity.id += itemSpecificity.id;
					specificity.attr += itemSpecificity.attr;
					specificity.tag += itemSpecificity.tag;
				}
			}

			return specificity;
		};

		// A nested rule is relative to its parent rule: the nesting selector `&`, explicit or implied, has the specificity
		// of the most specific selector of the parent rule, like `:is()`. https://www.w3.org/TR/css-nesting-1/#nest-selector
		const nestedScores = new Map<nodes.Node, Specificity>();
		const calculateNestedScore = (node: nodes.Node): Specificity => {
			let specificity = nestedScores.get(node);
			if (specificity) {
				return specificity;
			}

			const nestingParent = getNestingParent(node);
			let mostSpecificParent = new Specificity();
			if (nestingParent) {
				for (const parentSelector of nestingParent.ruleSet.getSelectors().getChildren()) {
					const parentSpecificity = calculateNestedScore(parentSelector);
					if (compareSpecificity(parentSpecificity, mostSpecificParent) > 0) {
						mostSpecificParent = parentSpecificity;
					}
				}
			}

			nestingSelectorSpecificity = mostSpecificParent;
			specificity = calculateScore(node);

			let hasNestingSelector = false;
			node.accept(child => {
				hasNestingSelector ||= child.type === nodes.NodeType.SelectorCombinator;
				return !hasNestingSelector;
			});
			if (nestingParent?.implicit && !hasNestingSelector) {
				// implied `& ` in front of the selector
				specificity.id += mostSpecificParent.id;
				specificity.attr += mostSpecificParent.attr;
				specificity.tag += mostSpecificParent.tag;
			}

			nestedScores.set(node, specificity);
			return specificity;
		};

		const specificity = calculateNestedScore(node);
		return `[${l10n.t('Selector Specificity')}](https://developer.mozilla.org/docs/Web/CSS/Specificity): (${specificity.id}, ${specificity.attr}, ${specificity.tag})`;
	}
}

class SelectorElementBuilder {
	private prev: nodes.Node | null;
	private element: Element;

	public constructor(element: Element) {
		this.prev = null;
		this.element = element;
	}

	public processSelector(selector: nodes.Selector): void {
		let parentElement: Element | null = null;

		if (!(this.element instanceof RootElement)) {
			if (selector.getChildren().some((c) => c.hasChildren() && c.getChild(0)!.type === nodes.NodeType.SelectorCombinator)) {
				const curr = this.element.findRoot();
				if (curr.parent instanceof RootElement) {
					parentElement = this.element;

					// the parent selector is referenced with `&`: move the whole parent context,
					// including preceding siblings (`a + b`, `a ~ b`), out of the root
					const root = curr.parent;
					const context = new RootElement();
					for (const child of root.children ?? []) {
						context.addChild(child);
					}
					root.children = null;

					this.element = root;
					this.prev = null;
				}
			}
		}

		for (const selectorChild of selector.getChildren()) {
			if (selectorChild instanceof nodes.SimpleSelector) {
				if (this.prev instanceof nodes.SimpleSelector) {
					const labelElement = new LabelElement('\u2026');
					this.element.addChild(labelElement);
					this.element = labelElement;
				} else if (this.prev && (this.prev.matches('+') || this.prev.matches('~')) && this.element.parent) {
					this.element = <Element>this.element.parent;
				}

				if (this.prev && this.prev.matches('~')) {
					this.element.addChild(new LabelElement('\u22EE'));
				}

				const thisElement = toElement(<nodes.SimpleSelector>selectorChild, parentElement);
				const root = thisElement.findRoot();

				if (root.parent instanceof RootElement && root.parent.children) {
					// a referenced parent selector can come with preceding siblings
					for (const sibling of [...root.parent.children]) {
						this.element.addChild(sibling);
					}
				} else {
					this.element.addChild(root);
				}
				this.element = thisElement;
			}
			if (
				selectorChild instanceof nodes.SimpleSelector ||
				selectorChild.type === nodes.NodeType.SelectorCombinatorParent ||
				selectorChild.type === nodes.NodeType.SelectorCombinatorShadowPiercingDescendant ||
				selectorChild.type === nodes.NodeType.SelectorCombinatorSibling ||
				selectorChild.type === nodes.NodeType.SelectorCombinatorAllSiblings
			) {
				this.prev = selectorChild;
			}
		}
	}
}

function isNewSelectorContext(node: nodes.Node): boolean {
	switch (node.type) {
		case nodes.NodeType.MixinDeclaration:
		case nodes.NodeType.Stylesheet:
			return true;
	}
	return false;
}

function getParentRuleSet(ruleSet: nodes.Node | null): nodes.RuleSet | null {
	if (ruleSet instanceof nodes.RuleSet) {
		let parent = ruleSet.getParent(); // parent of the selector's ruleset
		while (parent && !isNewSelectorContext(parent)) {
			if (parent instanceof nodes.RuleSet) {
				return parent.getSelectors().matches('@at-root') ? null : parent;
			}
			parent = parent.getParent();
		}
	}
	return null;
}

/**
 * The rule that `&` refers to in the given selector, and whether the selector is relative to it without an explicit `&`.
 */
function getNestingParent(selector: nodes.Node): { ruleSet: nodes.RuleSet; implicit: boolean } | null {
	const ruleSet = selector.getParent();
	if (!(ruleSet instanceof nodes.RuleSet)) {
		return null;
	}
	// `@at-root .a, .b` and `@at-root { }` move rules to the root, but an explicit `&` still refers to the parent
	let implicit = !ruleSet.getSelectors().getChild(0)?.getText().startsWith('@at-root');
	for (let parent = ruleSet.getParent(); parent && !isNewSelectorContext(parent); parent = parent.getParent()) {
		if (parent.type === nodes.NodeType.Scope) {
			return null; // rules in `@scope` are relative to `:where(:scope)`, which adds nothing
		}
		if (parent instanceof nodes.RuleSet) {
			const keepsParentRules = atRootKeepsParentRules(parent);
			if (keepsParentRules === undefined) {
				return { ruleSet: parent, implicit };
			}
			implicit &&= keepsParentRules;
		}
	}
	return null;
}

/**
 * For an `@at-root { }` block, whether the rules in it stay nested in the parent style rules: only a `(with: …)` or
 * `(without: …)` query can keep them, see https://sass-lang.com/documentation/at-rules/at-root/#beyond-style-rules.
 * `undefined` if the rule is not an `@at-root` block.
 */
function atRootKeepsParentRules(ruleSet: nodes.RuleSet): boolean | undefined {
	const match = /^@at-root\s*(?:\(\s*(with|without)\s*:([^)]*)\))?$/.exec(ruleSet.getSelectors().getText());
	if (!match) {
		return undefined;
	}
	if (!match[1]) {
		return false; // same as `(without: rule)`
	}
	const names = match[2].trim().split(/\s+/);
	const includesRules = names.includes('rule') || names.includes('all');
	return match[1] === 'with' ? includesRules : !includesRules;
}

export function selectorToElement(node: nodes.Selector): Element | null {
	if (node.matches('@at-root')) {
		return null;
	}
	const root: Element = new RootElement();
	const parentRuleSets: nodes.RuleSet[] = [];
	for (let parent = getParentRuleSet(node.getParent()); parent; parent = getParentRuleSet(parent)) {
		parentRuleSets.push(parent);
	}

	const builder = new SelectorElementBuilder(root);

	for (let i = parentRuleSets.length - 1; i >= 0; i--) {
		const selector = <nodes.Selector>parentRuleSets[i].getSelectors().getChild(0);
		if (selector) {
			builder.processSelector(selector);
		}
	}

	builder.processSelector(node);
	return root;
}
