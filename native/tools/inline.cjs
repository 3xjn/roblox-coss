// Use the same AST walk for Tailwind discovery and roblox-ts lowering.
const fs = require("node:fs");
const path = require("node:path");
function visitFile(ts, file, resolve, ctx) {
  const f = ts.factory;
  const tags = new Map();
  for (const stmt of file.statements) {
    if (!ts.isImportDeclaration(stmt)) continue;
    const spec = stmt.moduleSpecifier.text;
    if (
      !spec.startsWith(".") ||
      path.resolve(path.dirname(file.fileName), spec) !==
        path.resolve("src/components/ui")
    )
      continue;
    const names = stmt.importClause?.namedBindings;
    if (names && ts.isNamedImports(names))
      for (const binding of names.elements) {
        if (
          ["Box", "Button", "Text"].includes(
            (binding.propertyName ?? binding.name).text,
          )
        )
          tags.set(
            binding.name.text,
            (binding.propertyName ?? binding.name).text,
          );
      }
  }
  if (!tags.size) return file;
  function fail(node, msg) {
    const pos = file.getLineAndCharacterOfPosition(node.getStart(file));
    throw Error(file.fileName + ":" + (pos.line + 1) + ": " + msg);
  }
  function lower(node, tag) {
    if (node && ts.isParenthesizedExpression(node))
      return lower(node.expression, tag);
    if (node && ts.isConditionalExpression(node))
      return f.updateConditionalExpression(
        node,
        node.condition,
        node.questionToken,
        lower(node.whenTrue, tag),
        node.colonToken,
        lower(node.whenFalse, tag),
      );
    if (!node || !ts.isStringLiteralLike(node))
      fail(
        node ?? file,
        "className requires a string literal or a ternary with literal branches",
      );
    if (tag !== "Button" && /(^|[\s:])hover:/.test(node.text))
      fail(node, "hover: is currently supported only on Button");
    const id = resolve(node.text);
    if (id === undefined)
      fail(node, "Uncompiled className. Run npm run build.");
    return f.createNumericLiteral(id);
  }
  function visit(node) {
    // React Lua excludes strings from ReactNode. Put literal text and
    // single JSX expressions on a typed prop before roblox-ts checks JSX.
    if (
      ctx &&
      ts.isJsxElement(node) &&
      tags.has(node.openingElement.tagName.text)
    ) {
      const children = node.children.filter(
        (c) => !ts.isJsxText(c) || c.text.trim(),
      );
      const child = children[0];
      if (
        children.length === 1 &&
        (ts.isJsxText(child) || (ts.isJsxExpression(child) && child.expression))
      ) {
        const opening = visit(node.openingElement);
        const value = ts.isJsxText(child)
          ? f.createStringLiteral(child.text.trim())
          : ts.visitEachChild(child, visit, ctx);
        const attrs = f.updateJsxAttributes(opening.attributes, [
          ...opening.attributes.properties,
          f.createJsxAttribute(f.createIdentifier("content"), value),
        ]);
        return f.createJsxSelfClosingElement(
          opening.tagName,
          opening.typeArguments,
          attrs,
        );
      }
    }
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      tags.has(node.tagName.text)
    ) {
      const props = [...node.attributes.properties];
      const index = props.findIndex(
        (p) => ts.isJsxAttribute(p) && p.name.text === "className",
      );
      if (index < 0)
        fail(node, "Provide an explicit className on native UI primitives");
      const attr = props[index],
        value = attr.initializer;
      if (!value) fail(attr, "Missing className value");
      const expr = lower(
        ts.isJsxExpression(value) ? value.expression : value,
        tags.get(node.tagName.text),
      );
      if (ctx) {
        props[index] = f.createJsxAttribute(
          f.createIdentifier("styleId"),
          f.createJsxExpression(undefined, expr),
        );
        const element = ts.isJsxOpeningElement(node) ? node.parent : node;
        if (
          ts.isJsxElement(element.parent) &&
          !props.some((p) => p.name?.text === "order")
        ) {
          props.push(
            f.createJsxAttribute(
              f.createIdentifier("order"),
              f.createJsxExpression(
                undefined,
                f.createNumericLiteral(
                  element.parent.children.indexOf(element),
                ),
              ),
            ),
          );
        }
        const attrs = f.updateJsxAttributes(node.attributes, props);
        return ts.isJsxOpeningElement(node)
          ? f.updateJsxOpeningElement(
              node,
              node.tagName,
              node.typeArguments,
              attrs,
            )
          : f.updateJsxSelfClosingElement(
              node,
              node.tagName,
              node.typeArguments,
              attrs,
            );
      }
    }
    if (ctx) return ts.visitEachChild(node, visit, ctx);
    ts.forEachChild(node, visit);
  }
  return visit(file);
}
module.exports = (_program, _config, { ts }) => {
  const ids = new Map(
    JSON.parse(fs.readFileSync("dist/classes.json", "utf8")).map((s, i) => [
      s,
      i,
    ]),
  );
  return (ctx) => (file) => visitFile(ts, file, (s) => ids.get(s), ctx);
};
module.exports.transform = visitFile;
module.exports.collect = (ts, file, resolve) => visitFile(ts, file, resolve);
