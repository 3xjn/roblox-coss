import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { browserBundle, documentHTML, fonts } from "./browser.mjs";

const mode = process.argv[2] ?? "darkwide",
  id = Number(process.argv[3] ?? 1),
  index = Number(process.argv[4] ?? 1);
if (
  !/^(dark|light)(wide|compact)$/.test(mode) ||
  !Number.isInteger(id) ||
  !Number.isInteger(index) ||
  index < 1 ||
  index > [0, 1, 3, 3, 3, 1, 2, 2, 1, 1, 1][id] ||
  id < 1 ||
  id > 10
)
  throw Error("Expected mode, example 1..10 and one-based trigger index");
const name =
  id <= 4
    ? "p-tooltip-" + id
    : [
        "p-input-group-21",
        "p-input-group-28",
        "p-input-group-29",
        "p-input-8",
        "p-input-group-7",
        "p-input-group-12",
      ][id - 5];
const kind = id >= 8 ? "popover" : "tooltip";
const folder = "dist/tooltip/" + mode + "/" + id + "-" + index;
mkdirSync(folder, { recursive: true });
const x = mode.endsWith("compact") ? 66 : 260;
const { code, css } = await browserBundle(
  [name],
  `const Demo=items["${name}"];createRoot(document.querySelector("main")).render(<Demo/>);`,
);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: x === 66 ? 390 : 1024, height: 679 },
  });
  await page.setContent(
    documentHTML(
      mode.startsWith("dark") ? "dark" : "light",
      await fonts(),
      css +
        `main{position:absolute;top:240px;left:${x}px;width:256px;display:flex;flex-direction:column;align-items:flex-start}`,
    ),
  );
  await page.evaluate(() =>
    Promise.all([...document.fonts].map((font) => font.load())),
  );
  await page.addScriptTag({ content: code });
  await page
    .locator(`main [data-slot=${kind}-trigger]`)
    .nth(index - 1)
    .hover({ timeout: 5000 });
  const surface = page.locator(`[data-slot=${kind}-popup]`);
  await surface.waitFor({ timeout: 5000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
  console.log(name, await surface.innerText(), await surface.boundingBox());
  await page.screenshot({ path: folder + "/browser.png" });
} finally {
  await browser.close();
}
const test = readFileSync("tests/tooltips.luau", "utf8")
  .replace(
    "local snapshot = nil",
    `local snapshot = {mode="${mode}",id=${id},index=${index}}`,
  )
  .replace("260, 240", x + ", 240");
console.log(
  execFileSync(
    "stud",
    [
      "exec",
      "-p",
      "dist/native.rbxlx",
      "--play",
      "--timeout",
      "90s",
      "--snap",
      folder + "/native.png",
      "-",
    ],
    { input: test, encoding: "utf8" },
  ),
);
