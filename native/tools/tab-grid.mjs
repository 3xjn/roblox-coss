import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML, fonts } from "./browser.mjs";
import { source } from "./registry.mjs";
const mode = process.argv[2] ?? "darkwide";
if (!/^(dark|light)(wide|compact)$/.test(mode))
  throw Error("Expected darkwide, darkcompact, lightwide or lightcompact");
const replay = process.argv[3] === "group-states";
const groups = replay || process.argv[3] === "groups";
const radios = process.argv[3] === "radios";
const binary = process.argv[3] === "binary";
const accordion = process.argv[3] === "accordion";
const fields = process.argv[3] === "fields";
const names = Object.keys(
  radios
    ? JSON.parse(readFileSync("dist/radios.json"))[mode]
    : binary
      ? JSON.parse(readFileSync("dist/binary.json"))[mode]
      : fields
        ? JSON.parse(readFileSync("dist/fields.json"))[mode]
        : source().examples,
)
  .filter(
    (n) =>
      radios ||
      binary ||
      fields ||
      (groups
        ? /^p-toggle-group-\d+$/
        : accordion
          ? /^p-accordion-\d+$/
          : /^p-tabs-\d+$/
      ).test(n),
  )
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const captures = replay
  ? JSON.parse(readFileSync("dist/toggle-groups.json"))[mode]
  : undefined;
const cells = names.flatMap((name) =>
  captures
    ? captures[name].states.map(({ path, pressed }, index) => ({
        name,
        key: name + "-" + index,
        path,
        pressed,
        paint: captures[name].views[index].children
          .filter((n) => n.choice)
          .map((n) => 1 - (n.style.bg[3] * n.style.opacity) / 255),
      }))
    : [{ name, key: name }],
);
const ids = cells.map((c) => c.key);
const width = radios ? 320 : groups ? 160 : binary ? 320 : fields ? 280 : 390,
  height = radios ? 198 : replay ? 120 : accordion ? 330 : fields ? 130 : 134,
  columns = radios
    ? 4
    : replay
      ? 8
      : binary
        ? 4
        : accordion
          ? 2
          : fields
            ? 4
            : 3,
  left = 184,
  top = replay ? 66 : 4;
const viewport = mode.endsWith("compact") ? 390 : 1024;
const rows = Math.ceil(ids.length / columns);
const out =
  (radios
    ? "dist/radio-grid/"
    : replay
      ? "dist/group-states/"
      : groups
        ? "dist/group-grid/"
        : binary
          ? "dist/binary-grid/"
          : accordion
            ? "dist/accordion-grid/"
            : fields
              ? "dist/field-grid/"
              : "dist/tab-grid/") + mode;
mkdirSync(out, { recursive: true });
const test = readFileSync("tests/tab-grid.luau", "utf8").replace(
  "-- SETTINGS",
  `local mode,w,h,columns,left,top,viewport="${mode}",${width},${height},${columns},${left},${top},${viewport}\nlocal radios=${radios}\nlocal fields,accordion,rows,binary,groups=${fields},${accordion},${rows},${binary},${groups}\nlocal cells=game:GetService("HttpService"):JSONDecode([=[${JSON.stringify(cells)}]=])`,
);
console.log(
  execFileSync(
    "stud",
    [
      "exec",
      "-p",
      "dist/native.rbxlx",
      "--play",
      "--timeout",
      "75s",
      "--snap",
      out + "/native.png",
      "-",
    ],
    { input: test, encoding: "utf8", timeout: 90000 },
  ),
);
const { code, css } = await browserBundle(
  names,
  `
const examples=${JSON.stringify(cells)}.map(({name,key})=>{const Demo=items[name];return <div key={key}><Demo/></div>});
createRoot(document.querySelector("main")).render(examples);`,
);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: viewport, height: 800 },
  });
  const grid = `main{display:grid;grid-template-columns:repeat(${columns},${width}px);grid-auto-rows:${height}px;width:${width * columns}px}`;
  await page.setContent(
    documentHTML(
      mode.startsWith("dark") ? "dark" : "light",
      await fonts(),
      css +
        grid +
        (binary
          ? "main>div>:first-child{vertical-align:top}"
          : fields
            ? "main>div{padding:4px 12px}"
            : ""),
    ),
  );
  await page.mouse.move(1, 750);
  await page.addScriptTag({ content: code });
  await page.waitForFunction(
    ([n, selector]) => document.querySelectorAll(selector).length === n,
    [
      ids.length,
      radios
        ? "main [role=radiogroup]"
        : groups
          ? "[data-slot=toggle-group]"
          : binary
            ? "main>div"
            : accordion
              ? "[data-slot=accordion]"
              : fields
                ? "main input,main textarea"
                : "[data-slot=tab-indicator]",
    ],
  );
  if (replay)
    await page.evaluate(async (cells) => {
      const groups = document.querySelectorAll("main [data-slot=toggle-group]");
      for (const [i, { path, pressed }] of cells.entries()) {
        const buttons = groups[i].querySelectorAll("button");
        for (const j of path) {
          buttons[j].click();
          await Promise.resolve();
        }
        if (
          [...buttons].some(
            (b, j) =>
              (b.getAttribute("aria-pressed") === "true") !== pressed[j],
          )
        )
          throw Error("Browser state mismatch " + i);
      }
    }, cells);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const reference = await page.screenshot({
    fullPage: true,
    path: out + "/browser.png",
  });
  const result = await page.evaluate(
    async ({ images, ids, width, height, left, top, columns, rows }) => {
      const canvas = document.createElement("canvas");
      canvas.width = columns * width;
      canvas.height = rows * height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const data = [];
      for (const [i, src] of images.entries()) {
        const img = new Image();
        img.src = "data:image/png;base64," + src;
        await img.decode();
        const dx = i ? left : 0,
          dy = i ? top : 0;
        if (img.width < canvas.width + dx || img.height < canvas.height + dy)
          throw Error("Truncated grid");
        ctx.drawImage(img, -dx, -dy);
        data.push(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
      }
      const diff = ctx.createImageData(canvas.width, canvas.height);
      const report = Object.fromEntries(
        ids.map((n) => [n, { changed: 0, over10: 0, peak: 0 }]),
      );
      for (let y = 0; y < canvas.height; y++)
        for (let x = 0; x < canvas.width; x++) {
          const offset = (y * canvas.width + x) * 4;
          const stats =
            report[
              ids[Math.floor(y / height) * columns + Math.floor(x / width)]
            ];
          let delta = 0;
          for (let k = 0; k < 3; k++)
            delta = Math.max(
              delta,
              Math.abs(data[0][offset + k] - data[1][offset + k]),
            );
          if (!stats) continue;
          if (delta) stats.changed++;
          if (delta > 10) stats.over10++;
          stats.peak = Math.max(stats.peak, delta);
          diff.data.set([Math.min(255, delta * 3), delta, delta, 255], offset);
        }
      ctx.putImageData(diff, 0, 0);
      return { report, png: canvas.toDataURL().split(",")[1] };
    },
    {
      ids,
      width,
      height,
      columns,
      rows,
      left,
      top,
      images: [
        reference.toString("base64"),
        readFileSync(out + "/native.png").toString("base64"),
      ],
    },
  );
  writeFileSync(out + "/diff.png", Buffer.from(result.png, "base64"));
  writeFileSync(out + "/report.json", JSON.stringify(result.report, null, 2));
  console.log(result.report);
} finally {
  await browser.close();
}
