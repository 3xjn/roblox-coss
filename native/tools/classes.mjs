import ts from "typescript";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { __unstable__loadDesignSystem } from "@tailwindcss/node";
import inline from "./inline.cjs";

export async function discover(css, config) {
  const ids = new Map();
  const files = (await readdir("src", { recursive: true }))
    .filter((f) => f.endsWith(".tsx"))
    .sort();
  for (const file of files) {
    const path = join("src", file);
    const src = ts.createSourceFile(
      path,
      await readFile(path, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    inline.collect(ts, src, (s) => {
      if (!ids.has(s)) ids.set(s, ids.size);
      return ids.get(s);
    });
  }
  // Keep the emitted utility element type available in builds with no inline JSX.
  const classes = ids.size ? [...ids.keys()] : [""];
  const candidates = [
    ...new Set(classes.flatMap((s) => s.trim().split(/\s+/).filter(Boolean))),
  ];
  await validate(candidates, css, config);
  return { classes, candidates };
}

// Restrict both the authoring syntax and the emitted declarations. For
// example text-ellipsis is a real utility but isn't a color or font size.
const supported = new Set([
  "width",
  "height",
  "padding",
  "padding-left",
  "padding-right",
  "padding-top",
  "padding-bottom",
  "padding-inline",
  "padding-block",
  "background-color",
  "border-radius",
  "border-style",
  "border-color",
  "border-width",
  "color",
  "font-weight",
  "--tw-font-weight",
  "text-align",
  "font-size",
  "line-height",
  "display",
  "flex",
  "flex-direction",
  "align-items",
  "justify-content",
  "gap",
  "column-gap",
  "row-gap",
]);
export async function validate(candidates, css, config) {
  const design = await __unstable__loadDesignSystem(css, config);
  const rules = design.candidatesToCss(candidates);
  for (const [i, candidate] of candidates.entries()) {
    const value = candidate.replace(/^(?:(?:sm|dark|hover):)*/, "");
    const declarations = rules[i]
      ?.split("@property")[0]
      .matchAll(/^\s+([-a-z]+): /gm);
    const props = Array.from(declarations ?? [], (m) => m[1]);
    if (
      !props.length ||
      props.some((prop) => !supported.has(prop)) ||
      !/^(?:flex|flex-1|flex-row|flex-col|items-(?:start|end|center)|justify-(?:start|end|center|between)|font-(?:normal|medium|semibold|bold)|(?:gap|gap-x|gap-y|rounded|w|h|size|p[xylrtb]?)-[^:]+|rounded|border|(?:bg|text|border)-[^:]+)$/.test(
        value,
      ) ||
      /^(?:border-(?:dashed|dotted|double|none)|text-(?:justify|start|end)|(?:w|h|size)-(?:screen|[lsd]v[hw]))$/.test(
        value,
      ) ||
      /\d(?:[sld]?v[hw]|vmin|vmax)/.test(value)
    )
      throw Error("Unsupported native Tailwind utility: " + candidate);
  }
}

// Force actual browser :hover on each independent probe. This preserves
// Tailwind's ordering and specificity, including dark and sm combinations.
export async function probes(page, classes) {
  await page.evaluate((classes) => {
    const root = document.createElement("div");
    root.id = "utility-probes";
    root.style.cssText =
      "position:fixed;left:-4000px;top:0;width:500px;height:500px";
    for (const [i, cls] of classes.entries()) {
      const el = document.createElement("div");
      el.className = cls;
      root.append(el);
      const hover = el.cloneNode();
      hover.id = "hover" + i;
      root.append(hover);
    }
    document.body.append(root);
  }, classes);
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument");
  for (const [i, cls] of classes.entries()) {
    if (!cls.includes("hover:")) continue;
    const { nodeId } = await client.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: "#hover" + i,
    });
    await client.send("CSS.forcePseudoState", {
      nodeId,
      forcedPseudoClasses: ["hover"],
    });
  }
}
