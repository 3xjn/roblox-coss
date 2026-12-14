import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import { readFileSync, readdirSync } from "node:fs";
import { validate } from "../tools/classes.mjs";
import inline from "../tools/inline.cjs";

test("gallery includes every upstream component family", () => {
  const examples = new Set();
  for (const name of ["Gallery.client", "Catalog"]) {
    const path = "src/demo/" + name + ".tsx";
    const source = ts.createSourceFile(
      path,
      readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
    );
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
        examples.add(node.tagName.getText(source).replace(/^C\./, ""));
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  // ToastStack renders one Toast per notification.
  if (examples.has("ToastStack")) examples.add("Toast");
  for (const file of readdirSync("../upstream").filter((file) =>
    file.endsWith(".tsx"),
  )) {
    const component = file
      .slice(0, -4)
      .split("-")
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join("");
    assert.ok(examples.has(component), "Missing example for " + file);
  }
});

function collect(body) {
  const file = ts.createSourceFile(
    "src/demo/Probe.tsx",
    'import {Button as Action} from "../components/ui";' + body,
    ts.ScriptTarget.Latest,
    true,
  );
  const found = [];
  inline.collect(ts, file, (name) => found.push(name) - 1);
  return found;
}
test("collect both alternatives and leave unrelated className props alone", () => {
  assert.deepEqual(
    collect(
      '<Action className={hot?"bg-red-500":"bg-blue-500"}>Save</Action>; <Other className={runtime}/>;',
    ),
    ["bg-red-500", "bg-blue-500"],
  );
});
test("dynamic strings fail before compilation", () => {
  assert.throws(
    () => collect('<Action className={prefix+"-500"}/>'),
    /literal/,
  );
});
test("reject valid Tailwind outside the native subset and invalid tokens", async () => {
  for (const token of [
    "shadow-lg",
    "md:bg-white",
    "typo",
    "text-ellipsis",
    "w-screen",
  ]) {
    await assert.rejects(
      validate([token], '@import "tailwindcss" source(none);', {
        base: process.cwd(),
        onDependency() {},
      }),
      /Unsupported native/,
    );
  }
});
test("the card compiles to native style references and keeps label changes", () => {
  const output = readFileSync("dist/out/demo/Notifications.luau", "utf8");
  assert.doesNotMatch(output, /className|bg-emerald|hover:|sm:px/);
  assert.match(output, /styleId = if/);
  assert.match(output, /content = if saved then "Saved" else "Save changes"/);
  const themes = JSON.parse(readFileSync("dist/styles.json"));
  const classes = JSON.parse(readFileSync("dist/classes.json"));
  const id = classes.findIndex((s) => s.includes("sm:px-6"));
  assert.ok(id >= 0);
  assert.equal(themes.darkwide.utilities[2 * id].x, 24);
  assert.equal(themes.darkcompact.utilities[2 * id].x, 20);
  const hover = classes.findIndex((s) => s.includes("hover:bg-emerald-800"));
  assert.ok(hover >= 0);
  const slots = themes.darkwide.utilities;
  assert.notDeepEqual(slots[2 * hover].bg, slots[2 * hover + 1].bg);
});
