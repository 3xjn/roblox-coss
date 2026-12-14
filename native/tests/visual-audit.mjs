import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { resume, summarize } from "../tools/visual-audit.mjs";

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "coss-grids-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("visual audit counts every state but groups limitations once per example", (t) => {
  const dir = fixture(t);
  const coverage = {
    examples: {
      a: { modes: ["darkwide", "lightwide"], unsupported: ["shadow"] },
      b: { modes: ["darkwide", "lightwide"], unsupported: ["text"] },
    },
  };
  const runs = ["darkwide", "lightwide"].map((mode) => ({
    dir,
    mode,
    grid: "fixture",
  }));
  const exact = { changed: 0, over10: 0, peak: 0, absoluteRgb: 0 },
    delta = { changed: 10, over10: 1, peak: 11, absoluteRgb: 25 };
  writeFileSync(
    join(dir, "cases.json"),
    JSON.stringify({ a0: "a", a1: "a", b: "b" }),
  );
  writeFileSync(
    join(dir, "report.json"),
    JSON.stringify({ a0: delta, a1: delta, b: exact }),
  );
  const stats = summarize(coverage, runs);
  assert.equal(stats.examples, 2);
  assert.equal(stats.cases.length, 6);
  assert.equal(stats.exactCells, 2);
  assert.deepEqual(stats.gaps, [{ gap: "shadow", examples: 1 }]);
  assert.equal(stats.cases[0].id, "a");
  assert.throws(
    () => summarize(coverage, [{ dir, mode: "unknown" }]),
    /Invalid comparison/,
  );
  writeFileSync(join(dir, "report.json"), JSON.stringify({ a0: exact }));
  assert.throws(() => summarize(coverage, runs), /Incomplete comparison/);
});
test("resuming requires matching inputs, reports and all screenshots", (t) => {
  const dir = fixture(t),
    stamp = join(dir, "audit.json");
  const hash = createHash("sha256");
  for (const name of [
    "native.png",
    "browser.png",
    "diff.png",
    "report.json",
    "cases.json",
  ]) {
    const path = join(dir, name);
    writeFileSync(path, name);
    hash.update(JSON.stringify([path, name.length])).update(name);
  }
  const data = { key: "build", time: "then", digest: hash.digest("hex") };
  assert.equal(resume(dir, "build"), undefined);
  writeFileSync(stamp, JSON.stringify(data));
  assert.deepEqual(resume(dir, "build"), data);
  assert.equal(resume(dir, "other"), undefined);
  writeFileSync(join(dir, "native.png"), "changed");
  assert.equal(resume(dir, "build"), undefined);
  rmSync(join(dir, "report.json"));
  assert.equal(resume(dir, "build"), undefined);
  writeFileSync(stamp, "{");
  assert.equal(resume(dir, "build"), undefined);
});
