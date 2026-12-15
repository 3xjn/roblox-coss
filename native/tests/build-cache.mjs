import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { buildCache } from "../tools/build-cache.mjs";

test("incremental emission requires intact outputs, transform inputs and a successful prior build", (t) => {
  const root = mkdtempSync(join(tmpdir(), "coss-compile-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const path = (name) => join(root, name);
  mkdirSync(path("dist/out/components"), { recursive: true });
  mkdirSync(path("tools"));
  const info = "dist/tsconfig.tsbuildinfo";
  const output = "dist/out/components/Editor.luau";
  const inputs = [
    "tsconfig.json",
    "package-lock.json",
    "tools/inline.cjs",
    "dist/classes.json",
  ];
  for (const name of inputs) writeFileSync(path(name), "original");
  buildCache(root, "prepare");
  function success() {
    writeFileSync(path(info), "ts");
    writeFileSync(path(output), "lua");
    buildCache(root, "record");
  }
  success();
  assert.equal(buildCache(root, "prepare"), true);
  assert.ok(existsSync(path(info)));
  assert.equal(buildCache(root, "prepare"), false);
  assert.ok(!existsSync(path(info)));
  for (const name of [...inputs, info, output]) {
    success();
    writeFileSync(path(name), "changed");
    assert.equal(buildCache(root, "prepare"), false, name);
    assert.ok(!existsSync(path(info)));
  }
  success();
  rmSync(path(output));
  assert.equal(buildCache(root, "prepare"), false);
});
