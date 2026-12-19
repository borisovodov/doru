// The nls checks run on source with comments removed. The Oxc parser knows
// TSX, JSX text, strings, templates and regex literals, so `//` inside a URL
// or a string is not mistaken for a comment.
import { parseSync } from 'oxc-parser';

/** Replaces comments with spaces while preserving line positions. */
export function stripComments(filename: string, source: string): string {
  const { comments } = parseSync(filename, source);
  let result = source;
  for (const comment of [...comments].reverse()) {
    const commented = source.slice(comment.start, comment.end).replace(/[^\n]/g, ' ');
    result = result.slice(0, comment.start) + commented + result.slice(comment.end);
  }
  return result;
}

export interface HardcodedPresentationString {
  line: number;
  text: string;
}

interface AstNode {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

const USER_FACING_OPTION_KEYS = new Set(['message', 'detail', 'title', 'buttonLabel', 'buttons']);
const DIALOG_METHODS = new Set(['showErrorBox', 'showMessageBox', 'showOpenDialog', 'showSaveDialog']);
const hasLetters = (text: string): boolean => /\p{L}/u.test(text);

function isNode(value: unknown): value is AstNode {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { type?: unknown }).type === 'string' &&
    typeof (value as { start?: unknown }).start === 'number' &&
    typeof (value as { end?: unknown }).end === 'number'
  );
}

function staticText(node: AstNode): string | undefined {
  if (node.type === 'Literal' && typeof node['value'] === 'string') {
    return node['value'];
  }
  if (node.type === 'TemplateLiteral' && Array.isArray(node['quasis'])) {
    return node['quasis']
      .map((quasi) => {
        if (!isNode(quasi)) {
          return '';
        }
        const value = quasi['value'];
        if (typeof value !== 'object' || value === null) {
          return '';
        }
        const cooked = (value as { cooked?: unknown }).cooked;
        const raw = (value as { raw?: unknown }).raw;
        return typeof cooked === 'string' ? cooked : typeof raw === 'string' ? raw : '';
      })
      .join('');
  }
  return undefined;
}

function propertyName(property: AstNode): string | undefined {
  const key = property['key'];
  if (!isNode(key)) {
    return undefined;
  }
  if (key.type === 'Identifier' && typeof key['name'] === 'string') {
    return key['name'];
  }
  if (key.type === 'Literal' && typeof key['value'] === 'string') {
    return key['value'];
  }
  return undefined;
}

function collectFilterNameLiterals(node: AstNode, found: Array<{ node: AstNode; text: string }>): void {
  if (node.type === 'ConditionalExpression') {
    for (const key of ['consequent', 'alternate']) {
      const child = node[key];
      if (isNode(child)) {
        collectFilterNameLiterals(child, found);
      }
    }
    return;
  }
  if (node.type === 'LogicalExpression') {
    for (const key of ['left', 'right']) {
      const child = node[key];
      if (isNode(child)) {
        collectFilterNameLiterals(child, found);
      }
    }
    return;
  }
  if (node.type === 'ArrayExpression' && Array.isArray(node['elements'])) {
    for (const element of node['elements']) {
      if (isNode(element)) {
        collectFilterNameLiterals(element, found);
      }
    }
    return;
  }
  if (node.type === 'ObjectExpression' && Array.isArray(node['properties'])) {
    for (const property of node['properties']) {
      if (!isNode(property) || property.type !== 'Property' || propertyName(property) !== 'name') {
        continue;
      }
      const value = property['value'];
      if (isNode(value)) {
        collectArgumentLiterals(value, found);
      }
    }
  }
}

function collectArgumentLiterals(node: AstNode, found: Array<{ node: AstNode; text: string }>): void {
  if (node.type === 'TemplateLiteral') {
    const text = staticText(node);
    if (text !== undefined && hasLetters(text)) {
      found.push({ node, text });
      return;
    }
    const expressions = node['expressions'];
    if (Array.isArray(expressions)) {
      for (const expression of expressions) {
        if (isNode(expression)) {
          collectArgumentLiterals(expression, found);
        }
      }
    }
    return;
  }
  const direct = staticText(node);
  if (direct !== undefined) {
    found.push({ node, text: direct });
    return;
  }
  if (node.type === 'NewExpression') {
    const callee = node['callee'];
    const args = node['arguments'];
    if (isNode(callee) && callee.type === 'Identifier' && callee['name'] === 'Error' && Array.isArray(args)) {
      const first: unknown = args[0];
      if (isNode(first)) {
        collectArgumentLiterals(first, found);
      }
    }
    return;
  }
  if (node.type === 'LogicalExpression') {
    for (const key of ['left', 'right']) {
      const child = node[key];
      if (isNode(child)) {
        collectArgumentLiterals(child, found);
      }
    }
    return;
  }
  if (node.type === 'BinaryExpression') {
    // Only string concatenation builds message text; comparisons such as
    // `kind === 'error'` must not be reported as user-facing strings.
    if (node['operator'] === '+') {
      for (const key of ['left', 'right']) {
        const child = node[key];
        if (isNode(child)) {
          collectArgumentLiterals(child, found);
        }
      }
    }
    return;
  }
  if (node.type === 'ConditionalExpression') {
    for (const key of ['consequent', 'alternate']) {
      const child = node[key];
      if (isNode(child)) {
        collectArgumentLiterals(child, found);
      }
    }
    return;
  }
  if (node.type === 'ArrayExpression' && Array.isArray(node['elements'])) {
    for (const element of node['elements']) {
      if (isNode(element)) {
        collectArgumentLiterals(element, found);
      }
    }
    return;
  }
  if (node.type === 'ObjectExpression' && Array.isArray(node['properties'])) {
    for (const property of node['properties']) {
      if (!isNode(property) || property.type !== 'Property') {
        continue;
      }
      const name = propertyName(property);
      if (name === undefined) {
        continue;
      }
      const value = property['value'];
      if (name === 'filters') {
        if (isNode(value)) {
          collectFilterNameLiterals(value, found);
        }
        continue;
      }
      if (!USER_FACING_OPTION_KEYS.has(name) || !isNode(value)) {
        continue;
      }
      collectArgumentLiterals(value, found);
    }
  }
}

function isShowCall(callee: AstNode): boolean {
  if (callee.type === 'Identifier' && typeof callee['name'] === 'string') {
    return /^show[A-Z]/.test(callee['name']);
  }
  if (callee.type !== 'MemberExpression') {
    return false;
  }
  const object = callee['object'];
  const property = callee['property'];
  return (
    isNode(object) &&
    object.type === 'Identifier' &&
    object['name'] === 'dialog' &&
    isNode(property) &&
    property.type === 'Identifier' &&
    typeof property['name'] === 'string' &&
    DIALOG_METHODS.has(property['name'])
  );
}

function walkAst(node: AstNode, visit: (node: AstNode) => void): void {
  visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'type' || key === 'start' || key === 'end') {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (isNode(item)) {
          walkAst(item, visit);
        }
      }
    } else if (isNode(value)) {
      walkAst(value, visit);
    }
  }
}

/**
 * Finds literal user-facing strings passed to main-process presentation
 * helpers (`show*`) or Electron dialog calls. `nls.t('…')` keys are call
 * expressions, not string literals, so they stay unflagged.
 */
export function findHardcodedPresentationStrings(filename: string, source: string): HardcodedPresentationString[] {
  const { program } = parseSync(filename, source);
  const findings: HardcodedPresentationString[] = [];
  walkAst(program as unknown as AstNode, (node) => {
    if (node.type !== 'CallExpression') {
      return;
    }
    const callee = node['callee'];
    const args = node['arguments'];
    if (!isNode(callee) || !isShowCall(callee) || !Array.isArray(args)) {
      return;
    }
    const literals: Array<{ node: AstNode; text: string }> = [];
    for (const arg of args) {
      if (isNode(arg)) {
        collectArgumentLiterals(arg, literals);
      }
    }
    for (const literal of literals) {
      if (hasLetters(literal.text)) {
        findings.push({
          line: source.slice(0, literal.node.start).split('\n').length,
          text: literal.text.trim(),
        });
      }
    }
  });
  return findings;
}
