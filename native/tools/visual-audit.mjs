import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { source } from "./registry.mjs";
import { visualGrids } from "./visual-grids.mjs";

const modes = ["darkwide", "lightwide", "darkcompact", "lightcompact"];
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const write = (file, value) =>
  writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
function digest(files) {
  const hash = createHash("sha256");
  for (const file of files) {
    const bytes = readFileSync(file);
    hash.update(JSON.stringify([file, bytes.length])).update(bytes);
  }
  return hash.digest("hex");
}
function inputs() {
  const captures =
    "coverage actions binary calendars cards check-groups content fields flights joined numbers otp radios routes toggle-groups".split(
      " ",
    );
  return digest([
    "dist/native.rbxlx",
    "tests/tab-grid.luau",
    "package-lock.json",
    process.env.COSS_THEME || "theme.css",
    ...readdirSync("tools")
      .filter((f) => f.endsWith(".mjs"))
      .sort()
      .map((f) => "tools/" + f),
    ...captures.map((f) => "dist/" + f + ".json"),
  ]);
}
function artifacts(dir) {
  return digest(
    ["native.png", "browser.png", "diff.png", "report.json", "cases.json"].map(
      (f) => join(dir, f),
    ),
  );
}
export function resume(dir, key) {
  try {
    const stamp = json(join(dir, "audit.json"));
    if (stamp.key === key && stamp.digest === artifacts(dir)) return stamp;
  } catch (e) {
    if (e.code !== "ENOENT" && !(e instanceof SyntaxError)) throw e;
  }
}

export function summarize(coverage, runs) {
  const cases = [],
    affected = new Map(),
    sampled = new Set();
  for (const { mode, grid, dir } of runs) {
    const names = json(join(dir, "cases.json")),
      report = json(join(dir, "report.json"));
    if (
      !Object.keys(names).length ||
      Object.keys(names).length !== Object.keys(report).length
    )
      throw Error("Incomplete comparison " + dir);
    for (const [key, id] of Object.entries(names)) {
      const stats = report[key],
        entry = coverage.examples[id];
      if (
        !Object.hasOwn(coverage.examples, id) ||
        !entry.modes.includes(mode) ||
        !stats ||
        ![stats.changed, stats.over10, stats.peak, stats.absoluteRgb].every(
          (n) => Number.isInteger(n) && n >= 0,
        ) ||
        stats.over10 > stats.changed ||
        stats.peak > 255 ||
        stats.absoluteRgb < stats.changed ||
        stats.absoluteRgb > stats.changed * stats.peak * 3
      )
        throw Error("Invalid comparison " + dir + " " + key);
      cases.push({ grid, mode, key, id, ...stats });
      sampled.add(id);
      if (stats.changed)
        for (const gap of entry.unsupported) {
          if (!affected.has(gap)) affected.set(gap, new Set());
          affected.get(gap).add(id);
        }
    }
  }
  // These are overlapping known limitations, never an attribution of
  // individual pixels to a cause or evidence of behavior/performance.
  const gaps = Array.from(affected, ([gap, ids]) => ({
    gap,
    examples: ids.size,
  })).sort((a, b) => b.examples - a.examples);
  cases.sort((a, b) => b.over10 - a.over10 || b.changed - a.changed);
  return {
    examples: sampled.size,
    exactCells: cases.filter((c) => !c.changed).length,
    cases,
    gaps,
  };
}

function audit(args) {
  const reuse = args.includes("--resume");
  const grids = visualGrids("darkwide");
  const names = [...new Set(args.filter((s) => s !== "--resume"))];
  if (!names.length || names.some((g) => !Object.hasOwn(grids, g)))
    throw Error("Choose grids: " + Object.keys(grids).join(" "));
  const coverage = json("dist/coverage.json");
  if (source().revision !== coverage.revision)
    throw Error("Stale browser coverage");
  const build = inputs(),
    runs = [],
    failures = [];
  const output = "dist/visual-audit.json";
  rmSync(output, { force: true });
  for (const grid of names)
    for (const mode of modes) {
      const dir = join("dist", grids[grid][3], mode);
      const stampPath = join(dir, "audit.json");
      const key = JSON.stringify([
        build,
        grid,
        mode,
        process.env.CHROME_CHANNEL ?? "chrome",
        process.version,
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ]);
      try {
        const prev = reuse && resume(dir, key);
        if (prev) {
          runs.push({ mode, grid, dir, reused: true, time: prev.time });
          continue;
        }
        rmSync(stampPath, { force: true });
        execFileSync(process.execPath, ["tools/tab-grid.mjs", mode, grid], {
          stdio: "pipe",
          encoding: "utf8",
        });
        if (inputs() !== build) throw Error("Inputs changed during capture");
        const time = new Date().toISOString();
        write(stampPath, { key, time, digest: artifacts(dir) });
        runs.push({ mode, grid, dir, reused: false, time });
      } catch (error) {
        failures.push({
          mode,
          grid,
          message: (error.stderr || error.message).toString().slice(-1400),
        });
        process.exitCode = 1;
      }
    }
  if (inputs() !== build) throw Error("Inputs changed during audit");
  const summary = summarize(coverage, runs);
  write(output, {
    revision: coverage.revision,
    build,
    runs,
    failures,
    ...summary,
  });
  console.log(
    JSON.stringify({
      output,
      runs: runs.length,
      reused: runs.filter((r) => r.reused).length,
      failures: failures.length,
      examples: summary.examples,
      cells: summary.cases.length,
      exactCells: summary.exactCells,
      worst: summary.cases[0],
      common: summary.gaps.slice(0, 3),
    }),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  audit(process.argv.slice(2));
