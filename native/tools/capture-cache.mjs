import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";
import { themeSheet } from "./browser.mjs";

function hash(...parts) {
  const h = createHash("sha256");
  for (const part of parts)
    h.update(String(Buffer.byteLength(part)) + ":").update(part);
  return h.digest("hex");
}

// Follow each driver's local imports, including nested controls. particles.mjs
// dispatches every driver but contributes shared inspection code to all of them.
function sources(file, seen = new Set()) {
  if (seen.has(file)) return [];
  seen.add(file);
  const source = readFileSync(file, "utf8");
  const files = [file, source];
  for (const { fileName } of ts.preProcessFile(source).importedFiles) {
    if (fileName.startsWith("."))
      files.push(...sources(join(dirname(file), fileName), seen));
  }
  return files;
}
const probes = new Set([
  "binary",
  "check-groups",
  "content",
  "disclosures",
  "gauges",
  "radios",
  "sliders",
  "tabs",
  "toggle-groups",
]);
function outputs(name) {
  const files = ["dist/" + name + ".json"];
  if (probes.has(name)) files.push("dist/" + name + ".luau");
  if (name === "particles" || name === "tabs") {
    for (const file of readdirSync("dist/particles").sort()) {
      if (
        file.endsWith(".png") &&
        file.startsWith("p-tabs-") === (name === "tabs")
      )
        files.push("dist/particles/" + file);
    }
  }
  return hash(...files.flatMap((file) => [file, readFileSync(file)]));
}

export function captureCache(browser, faces, inventory, reuse) {
  const common = hash(
    JSON.stringify(inventory),
    themeSheet(),
    faces,
    browser.version(),
    process.env.CHROME_CHANNEL ?? "chrome",
    process.version,
    process.platform,
    process.arch,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    ...[
      "package-lock.json",
      "tools/particles.mjs",
      "tools/capture-cache.mjs",
      "tools/resolve.mjs",
    ].map((f) => readFileSync(f)),
    ...sources("tools/wrapping.mjs"),
    ...sources("tools/browser.mjs"),
    ...sources("tools/tabs.mjs"),
  );
  const hits = [];
  return {
    hits,
    async run(name, capture) {
      const driver = name === "combobox" ? "autocomplete" : name;
      const key = hash(
        common,
        name,
        ...(name === "particles" ? [] : sources("tools/" + driver + ".mjs")),
        ...(probes.has(name) ? [readFileSync("tests/" + name + ".luau")] : []),
      );
      const stamp = "dist/" + name + ".capture";
      if (reuse && existsSync(stamp)) {
        try {
          const [input, output] = readFileSync(stamp, "utf8").split(" ");
          if (input === key && output === outputs(name)) {
            const data = JSON.parse(
              readFileSync("dist/" + name + ".json", "utf8"),
            );
            hits.push(name);
            return data;
          }
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
      // Interrupted captures must never bless partial files.
      rmSync(stamp, { force: true });
      const result = await capture();
      writeFileSync(stamp, key + " " + outputs(name));
      return result;
    },
  };
}
