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
test("inline JSX lowers conditional classes and text without a gallery dependency", () => {
  const file = ts.createSourceFile(
    "src/demo/Probe.tsx",
    'import { Button } from "../components/ui"; <Button className={on?"bg-white":"bg-black"}>{on?"On":"Off"}</Button>',
    ts.ScriptTarget.Latest,
    true,
  );
  const result = ts.transform(file, [
    (ctx) => (node) =>
      inline.transform(ts, node, (s) => (s === "bg-white" ? 0 : 1), ctx),
  ]);
  const output = ts.createPrinter().printFile(result.transformed[0]);
  result.dispose();
  assert.doesNotMatch(output, /className|bg-white/);
  assert.match(output, /styleId=\{on \? 0 : 1\}/);
  assert.match(output, /content=\{on \? "On" : "Off"\}/);
});
