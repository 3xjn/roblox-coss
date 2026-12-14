import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import { readFileSync, readdirSync } from "node:fs";
import { validate } from "../tools/classes.mjs";
import inline from "../tools/inline.cjs";
import { revision } from "../tools/registry.mjs";

test("pinned registry accounts for each example and distinguishes generation from verification", () => {
  const read = (name) =>
    JSON.parse(readFileSync("dist/" + name + ".json", "utf8"));
  const inventory = read("registry"),
    coverage = read("coverage"),
    captures = read("particles");
  assert.equal(inventory.revision, revision);
  assert.equal(coverage.revision, revision);
  assert.equal(inventory.components.length, 56);
  assert.equal(Object.keys(inventory.examples).length, 531);
  assert.deepEqual(
    Object.keys(coverage.examples),
    Object.keys(inventory.examples),
  );
  const jsx = readFileSync("src/components/generated/examples.tsx", "utf8");
  const literals = Object.entries(inventory.examples).filter(
    ([, item]) => item.literalControl,
  );
  assert.equal(literals.length, 41);
  assert.equal(inventory.examples["p-button-17"].literalControl, undefined);
  for (const [name, { literalControl }] of literals) {
    assert.ok(jsx.includes('name="' + name + '"'));
    for (const theme of Object.values(captures)) {
      const { control, hover, press } = theme[name];
      assert.equal(
        control.tag,
        literalControl === "Button" ? "button" : "span",
      );
      assert.equal(
        Boolean(hover && press),
        control.tag === "button" && !control.disabled,
      );
    }
  }
  for (const name of [
    "p-alert-dialog-1",
    "p-alert-dialog-2",
    "p-preview-card-1",
  ]) {
    assert.deepEqual(coverage.examples[name].modes.sort(), [
      "darkcompact",
      "darkwide",
      "lightcompact",
      "lightwide",
    ]);
    assert.ok(jsx.includes('name="' + name + '"'));
    for (const theme of Object.values(captures)) {
      assert.ok(jsx.includes(JSON.stringify(theme[name].trigger.text)));
    }
  }
  for (const mode of ["dark", "light"]) {
    const wide = captures[mode + "wide"],
      mobile = captures[mode + "compact"];
    for (const key of [mode + "wide", mode + "compact"]) {
      const current = captures[key];
      const { defaultButton: base, body } = read("styles")[key];
      assert.ok(body.bg[3] > 0, "missing application background");
      const generated = current["p-button-1"].control.style;
      for (const prop of ["bg", "text", "radius"])
        assert.deepEqual(base[prop], generated[prop]);
      const item = current["p-button-30"];
      assert.ok(item.control.children[1].runs.length > 0);
      assert.equal(
        item.hover.children[1].bounds[0] - item.control.children[1].bounds[0],
        2,
      );
    }
    for (const id of ["p-alert-dialog-1", "p-alert-dialog-2"]) {
      assert.equal(wide[id].viewport.style.anchor, 0.25);
      assert.equal(mobile[id].viewport.style.anchor, 1);
      assert.equal(
        mobile[id].viewport.children[0].children.at(-1).style.direction,
        "column-reverse",
      );
    }
    const card = wide["p-preview-card-1"].card;
    assert.equal(card.style.width, 256);
    assert.equal(
      card.children[0].children[0].children[1].text.split("\n").length,
      3,
    );
    assert.ok(
      coverage.examples["p-preview-card-1"].unsupported.some((prop) =>
        prop.includes("box-shadow"),
      ),
    );
  }
});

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
