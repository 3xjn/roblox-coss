import { readFileSync } from "node:fs";
import ts from "typescript";
import { registry } from "./registry.mjs";
import { settle } from "./browser.mjs";

// Read defaults from the pinned packages. The side reported by a popup at
// the edge of the probe viewport can be a collision fallback.
function number(path, re) {
  const match = readFileSync(path, "utf8").match(re);
  if (!match) throw Error("Tooltip default changed in " + path);
  return Number(match[1]);
}
const base = "node_modules/@base-ui/react/tooltip/";
const delayMs = number(base + "utils/constants.js", /OPEN_DELAY = (\d+)/);
const timeoutMs = number(
  base + "provider/TooltipProvider.js",
  /timeout = (\d+)/,
);
const providers = new Map();
export function tipSpec(id) {
  if (providers.has(id)) return providers.get(id);
  const path = registry + "/particles/" + id + ".tsx";
  const ast = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
  );
  const ui = registry + "/ui/tooltip.tsx";
  const defaultSide = readFileSync(ui, "utf8").match(/side = "(\w+)"/)[1];
  const defaultGap = number(ui, /sideOffset = (\d+)/);
  const popups = [];
  let provider;
  function prop(node, key, fallback) {
    const attr = node.attributes.properties.find(
      (a) => ts.isJsxAttribute(a) && a.name.getText(ast) === key,
    );
    if (!attr) return fallback;
    const init = attr.initializer;
    if (init && ts.isStringLiteral(init) && typeof fallback === "string")
      return init.text;
    if (
      init &&
      ts.isJsxExpression(init) &&
      init.expression &&
      ts.isNumericLiteral(init.expression) &&
      typeof fallback === "number"
    )
      return Number(init.expression.text);
    throw Error("Unsupported " + key + " in " + id);
  }
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast);
      if (tag === "TooltipProvider") {
        if (provider) throw Error("Multiple tooltip providers in " + id);
        provider = node;
      }
      if (tag === "TooltipPopup" || tag === "TooltipContent")
        popups.push({
          side: prop(node, "side", defaultSide),
          gap: prop(node, "sideOffset", defaultGap),
        });
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  const first = popups[0];
  if (
    !first ||
    !["top", "right"].includes(first.side) ||
    popups.some((p) => p.side !== first.side || p.gap !== first.gap)
  )
    throw Error("Unsupported or mixed tooltip placement in " + id);
  const spec = {
    ...first,
    delay: (provider ? prop(provider, "delay", delayMs) : delayMs) / 1000,
    timeout: provider ? prop(provider, "timeout", timeoutMs) / 1000 : 0,
  };
  providers.set(id, spec);
  return spec;
}
export async function readTip(page, id, inspect) {
  const popup = page.locator("[data-slot=tooltip-popup]");
  await popup.waitFor();
  await settle(page);
  const n = await popup.evaluate(inspect);
  n.hint = tipSpec(id);
  const text = await popup.innerText();
  if (!text.trim()) throw Error("Missing tooltip content for " + id);
  n.text = text.trim();
  return n;
}
