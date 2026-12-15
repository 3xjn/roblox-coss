import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { captureCache } from "../tools/capture-cache.mjs";

// This test runs in its own node --test process. Never disturb a real capture.
test("capture reuse checks source dependencies, inputs, artifacts and interrupted runs", async (t) => {
  const cwd = process.cwd(),
    original = process.env.COSS_THEME;
  const dir = mkdtempSync(join(tmpdir(), "coss-capture-"));
  t.after(() => {
    process.chdir(cwd);
    if (original === undefined) delete process.env.COSS_THEME;
    else process.env.COSS_THEME = original;
    rmSync(dir, { recursive: true, force: true });
  });
  process.chdir(dir);
  process.env.COSS_THEME = "theme.css";
  mkdirSync("tools");
  mkdirSync("tests");
  mkdirSync("dist/particles", { recursive: true });
  for (const f of ["package-lock.json", "theme.css", "tests/tabs.luau"])
    writeFileSync(f, "");
  for (const name of [
    "particles",
    "inspect",
    "overlays",
    "capture-cache",
    "resolve",
    "browser",
    "tabs",
    "wrapping",
    "fields",
    "tips",
    "actions",
  ])
    writeFileSync("tools/" + name + ".mjs", "");
  writeFileSync("tools/fields.mjs", 'import { readTip } from "./tips.mjs";');
  writeFileSync(
    "tools/actions.mjs",
    'import pins from "./avatar-assets.json" with { type:"json" };',
  );
  writeFileSync("tools/avatar-assets.json", "{}");
  let calls = 0;
  const browser = { version: () => "test" };
  function run(name, reuse = true) {
    return captureCache(browser, "font", { revision: "test" }, reuse).run(
      name,
      async () => {
        const data = { id: ++calls };
        if (name === "tabs") {
          writeFileSync("dist/tabs.luau", "fixture");
          writeFileSync("dist/particles/p-tabs-1-darkwide-0.png", "pixels");
        }
        writeFileSync("dist/" + name + ".json", JSON.stringify(data));
        return data;
      },
    );
  }
  const a = await run("actions"),
    f = await run("fields");
  assert.deepEqual(await run("fields"), f);
  writeFileSync("tools/tips.mjs", "// changed");
  assert.notDeepEqual(await run("fields"), f);
  assert.deepEqual(await run("actions"), a);
  writeFileSync("theme.css", "/* another theme */");
  const themed = await run("actions");
  assert.notDeepEqual(themed, a);
  writeFileSync("dist/actions.json", "{}");
  const repaired = await run("actions");
  assert.notDeepEqual(repaired, themed);
  await assert.rejects(
    captureCache(browser, "font", { revision: "test" }, false).run(
      "actions",
      async () => {
        throw Error("failed");
      },
    ),
    /failed/,
  );
  assert.notDeepEqual(await run("actions"), repaired);
  const inFlight = captureCache(browser, "font", { revision: "test" }, false);
  writeFileSync("tools/tips.mjs", "// edit before fields pass");
  const stale = await inFlight.run("fields", async () => {
    const result = { id: ++calls };
    writeFileSync("dist/fields.json", JSON.stringify(result));
    return result;
  });
  assert.notDeepEqual(await run("fields"), stale);
  const overlay = await run("particles");
  const existing = await run("fields");
  writeFileSync("tools/overlays.mjs", "// drawer change");
  assert.notDeepEqual(await run("particles"), overlay);
  assert.deepEqual(await run("fields"), existing);
  writeFileSync("tools/inspect.mjs", "// shared CSS measurement change");
  assert.notDeepEqual(await run("fields"), existing);
  const tabs = await run("tabs");
  assert.deepEqual(await run("tabs"), tabs);
  rmSync("dist/tabs.luau");
  const restored = await run("tabs");
  assert.notDeepEqual(restored, tabs);
  writeFileSync("dist/particles/p-tabs-1-darkwide-0.png", "mismatch");
  assert.notDeepEqual(await run("tabs"), restored);
});
