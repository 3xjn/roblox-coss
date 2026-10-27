import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { twMerge } from 'tailwind-merge';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const upstream = path.join(root, 'upstream');
function cvaDefinition(file: string, name: string, singleDimension?: string) {
  const filename = path.join(upstream, file);
  const source = ts.createSourceFile(filename, fs.readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let definition: ts.CallExpression | undefined;
  function visit(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === name
      && node.initializer && ts.isCallExpression(node.initializer)) definition = node.initializer;
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (!definition || definition.expression.getText(source) !== 'cva' || definition.arguments.length !== 2)
    throw new Error(`The pinned ${name} CVA source shape changed; review the adapter.`);
  function literal(node: ts.Node | undefined): string | Record<string, unknown> {
    if (node && ts.isStringLiteralLike(node)) return node.text;
    if (node && ts.isObjectLiteralExpression(node)) return Object.fromEntries(node.properties.map(property => {
      if (!ts.isPropertyAssignment(property) || !property.name || ts.isComputedPropertyName(property.name))
        throw new Error('CVA metadata contains an unsupported property; review the upstream change.');
      const name = ts.isIdentifier(property.name) || ts.isStringLiteralLike(property.name)
        ? property.name.text : property.name.getText(source);
      return [name, literal(property.initializer)];
    }));
    throw new Error('CVA metadata is no longer literal data; review the upstream change.');
  }
  const base = literal(definition.arguments[0]);
  const config = literal(definition.arguments[1]);
  if (typeof base !== 'string' || typeof config === 'string') throw new Error(`Invalid ${name} CVA metadata`);
  if (Object.keys(config).some(key => key !== 'defaultVariants' && key !== 'variants'))
    throw new Error(`New ${name} CVA options require a runtime adapter review.`);
  function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(`Invalid ${name} variants`);
    return value as Record<string, unknown>;
  }
  function strings(value: unknown): Record<string, string> {
    const entries = Object.entries(record(value));
    if (entries.some(([, value]) => typeof value !== 'string')) throw Error(`Nonliteral ${name} variant value`);
    return Object.fromEntries(entries) as Record<string, string>;
  }
  const variants = record(config.variants);
  const variantOrder = Object.keys(variants);
  if (singleDimension !== undefined) {
    if (variantOrder.length !== 1 || variantOrder[0] !== singleDimension)
      throw Error(`New ${name} variant dimensions require an adapter review`);
    const choices = strings(variants[singleDimension]);
    const defaults = strings(config.defaultVariants);
    if (defaults[singleDimension] === undefined || choices[defaults[singleDimension]!] === undefined)
      throw Error(`Invalid ${name} default selection`);
    return { base, ...config, resolved: Object.fromEntries(Object.entries(choices).map(([key, value]) => [key, twMerge(base, value)])) };
  }
  if (variantOrder.length !== 2 || variantOrder.some(key => key !== 'variant' && key !== 'size'))
    throw Error(`New ${name} variant dimensions require an adapter review`);
  const sizes = strings(variants.size);
  const styles = strings(variants.variant);
  const defaults = strings(config.defaultVariants);
  if (defaults.size === undefined || sizes[defaults.size] === undefined || defaults.variant === undefined || styles[defaults.variant] === undefined)
    throw Error(`Invalid ${name} default selection`);
  // Match CVA's source property order, followed by Coss cn's actual merger.
  // Runtime overrides use separate compiled merger metadata below.
  const resolved = Object.fromEntries(Object.entries(styles).map(([variant, style]) => [variant,
    Object.fromEntries(Object.entries(sizes).map(([size, sizeClass]) => [size, twMerge(base,
      ...variantOrder.map(key => key === 'size' ? sizeClass : style))])),
  ]));
  return { base, ...config, resolved };
}
const button = cvaDefinition('button.tsx', 'buttonVariants');
const toggle = cvaDefinition('toggle.tsx', 'toggleVariants');
const badge = cvaDefinition('badge.tsx', 'badgeVariants');
const inputGroupAddon = cvaDefinition('input-group.tsx', 'inputGroupAddonVariants', 'align');
const sources = ['button.tsx', 'separator.tsx', 'toggle.tsx', 'input.tsx', 'input-group.tsx', 'badge.tsx', 'progress.tsx'].map(file => ({
  content: fs.readFileSync(path.join(upstream, file), 'utf8'), extension: 'tsx',
}));
const separatorSource = ts.createSourceFile('separator.tsx', sources[1]!.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const separatorClasses: string[] = [];
function visitSeparator(node: ts.Node) {
  if (ts.isJsxAttribute(node) && node.name.getText(separatorSource) === 'className'
    && node.initializer && ts.isJsxExpression(node.initializer)
    && node.initializer.expression && ts.isCallExpression(node.initializer.expression)) {
    const call = node.initializer.expression;
    if (call.expression.getText(separatorSource) !== 'cn' || !call.arguments[0]
      || !ts.isStringLiteralLike(call.arguments[0])) throw new Error('Review upstream Separator classes');
    separatorClasses.push(call.arguments[0].text);
  }
  ts.forEachChild(node, visitSeparator);
}
visitSeparator(separatorSource);
if (separatorClasses.length !== 1) throw new Error('Expected one upstream Separator class list');
const inputSource = ts.createSourceFile('input.tsx', sources[3]!.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let inputBase: string | undefined;
let inputControl: string | undefined;
const inputSizes: Record<string, string> = { default: '' };
const inputTypes: Record<string, string> = { text: '' };
function visitInput(node: ts.Node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(inputSource) === 'inputClassName') {
    const call = node.initializer;
    if (!call || !ts.isCallExpression(call) || call.expression.getText(inputSource) !== 'cn'
      || !call.arguments[0] || !ts.isStringLiteralLike(call.arguments[0])) throw Error('Review upstream Input base classes');
    inputBase = call.arguments[0].text;
    for (const argument of call.arguments.slice(1)) {
      if (!ts.isBinaryExpression(argument) || argument.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken
        || !ts.isStringLiteralLike(argument.right) || !ts.isBinaryExpression(argument.left)
        || argument.left.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken
        || !ts.isStringLiteralLike(argument.left.right)) throw Error('Review upstream Input class conditions');
      const condition = argument.left;
      const value = (condition.right as ts.StringLiteralLike).text;
      if (condition.left.getText(inputSource) === 'size' && ['sm', 'lg'].includes(value)) inputSizes[value] = argument.right.text;
      else if (condition.left.getText(inputSource) === 'props.type' && ['search', 'file'].includes(value))
        inputTypes[value] = argument.right.text;
      else throw Error('New Input type or condition requires an adapter review');
    }
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    && ts.isPrefixUnaryExpression(node.left) && node.left.operator === ts.SyntaxKind.ExclamationToken
    && node.left.operand.getText(inputSource) === 'unstyled' && ts.isStringLiteralLike(node.right)) {
    if (inputControl !== undefined) throw Error('Multiple Input wrapper class definitions');
    inputControl = node.right.text;
  }
  ts.forEachChild(node, visitInput);
}
visitInput(inputSource);
if (!inputBase || !inputControl || !inputSizes.sm || !inputSizes.lg) throw Error('Missing upstream Input class definitions');
const mergedInputSizes = Object.fromEntries(Object.entries(inputSizes).map(([size, classes]) => [size, twMerge(inputBase, classes)]));
const mergedInputTypes = Object.fromEntries(Object.entries(inputTypes).map(([type, classes]) => [type,
  Object.fromEntries(Object.entries(inputSizes).map(([size, sizeClasses]) => [size, twMerge(inputBase, sizeClasses, classes)])),
]));
function componentClass(file: string, name: string) {
  const filename = path.join(upstream, file);
  const source = ts.createSourceFile(filename, fs.readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const component = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === name);
  if (!component) throw Error(`Missing upstream ${name}`);
  const classes: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'className' && node.initializer && ts.isJsxExpression(node.initializer)) {
      const call = node.initializer.expression;
      if (!call || !ts.isCallExpression(call) || call.expression.getText(source) !== 'cn'
        || !call.arguments[0] || !ts.isStringLiteralLike(call.arguments[0])) throw Error(`Review upstream ${name} classes`);
      classes.push(call.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }
  visit(component);
  if (classes.length !== 1) throw Error(`Ambiguous upstream ${name} classes`);
  return twMerge(classes[0]!);
}
const inputGroup = {
  root: componentClass('input-group.tsx', 'InputGroup'),
  text: componentClass('input-group.tsx', 'InputGroupText'),
  addon: inputGroupAddon,
};
const progress = {
  root: componentClass('progress.tsx', 'Progress'),
  label: componentClass('progress.tsx', 'ProgressLabel'),
  track: componentClass('progress.tsx', 'ProgressTrack'),
  indicator: componentClass('progress.tsx', 'ProgressIndicator'),
  value: componentClass('progress.tsx', 'ProgressValue'),
};
const classData = { ...button, toggle, separator: separatorClasses[0], input: { base: inputBase, control: twMerge(inputControl), sizes: mergedInputSizes, types: mergedInputTypes }, inputGroup, badge, progress };

// Serialize literal data directly as a Luau table, preserving arbitrary string keys.
function luau(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return `{${Object.entries(value).map(([key, child]) => `[${JSON.stringify(key)}] = ${luau(child)}`).join(', ')}}`;
  }
  throw new Error('Unsupported component class data');
}
fs.writeFileSync(path.join(root, 'src/ComponentClasses.luau'), `-- Generated by scripts/build-component-classes.ts. Do not edit.\nreturn ${luau(classData)}\n`);
fs.writeFileSync(path.join(root, 'src/ComponentClasses.d.ts'), '// Generated by scripts/build-component-classes.ts. Do not edit.\ndeclare const classes: Readonly<Record<string, unknown>>;\nexport = classes;\n');
