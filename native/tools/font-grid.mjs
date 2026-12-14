// Measure the platform substitution against pinned Coss text, including baseline padding.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fonts, typography } from "./browser.mjs";
const light = process.argv.includes("--light");
const stroke = Number(process.env.STROKE ?? 1);
if (!Number.isFinite(stroke) || stroke < 0 || stroke > 1)
  throw Error("STROKE must be a transparency between 0 and 1");
const labels = process.argv.includes("--labels");
const dir =
  "dist/font-grid/" +
  (light ? "light" : "dark") +
  "-" +
  stroke +
  (labels ? "-labels" : "");
mkdirSync(dir, { recursive: true });
const config = {
  light,
  stroke,
  weights: [400, 500, 600, 700],
  sizes: [10, 11, 12, 13, 14, 15, 16, 18, 20],
  texts: labels ? ["Edit profile", "Username"] : ["Current month", "Dec 2026"],
  left: 188,
  top: 68,
  width: 162,
  height: 30,
  min: 10,
  max: 28,
};
const { weights, sizes, texts, left, top, width, height, min, max } = config;
if (!process.argv.includes("--reuse-native")) {
  const input =
    'local c=game:GetService("HttpService"):JSONDecode([=[' +
    JSON.stringify(config) +
    "]=])\n" +
    readFileSync("tests/font-grid.luau", "utf8");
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
      dir + "/native.png",
      "-",
    ],
    { input, timeout: 110000 },
  );
  writeFileSync(dir + "/config.json", JSON.stringify(config));
}
if (readFileSync(dir + "/config.json", "utf8") !== JSON.stringify(config))
  throw Error("Stale font grid");
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({
    viewport: {
      width: width * weights.length * texts.length,
      height: height * sizes.length,
    },
  });
  await page.setContent(
    "<style>" +
      (await fonts()) +
      typography +
      "body{margin:0;display:grid;grid-template-columns:repeat(" +
      weights.length * texts.length +
      "," +
      width +
      "px);color:" +
      (light ? "black;background:white" : "white;background:black") +
      ";text-align:center;line-height:" +
      height +
      "px}</style>" +
      sizes
        .flatMap((size) =>
          weights.flatMap((weight) =>
            texts.map(
              (text) =>
                '<div style="font-size:' +
                size +
                "px;font-weight:" +
                weight +
                '">' +
                text +
                "</div>",
            ),
          ),
        )
        .join(""),
  );
  await page.evaluate(() => document.fonts.ready);
  const web = await page.screenshot({ path: dir + "/browser.png" });
  const report = await page.evaluate(
    async ({ config, images }) => {
      const { weights, sizes, texts, left, top, width, height, min, max } =
        config;
      const [browser, native] = await Promise.all(
        images.map(async (src) => {
          const img = new Image();
          img.src = "data:image/png;base64," + src;
          await img.decode();
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0);
          return ctx;
        }),
      );
      if (
        native.canvas.width < left + browser.canvas.width ||
        native.canvas.height < top + (max - min + 1) * height
      )
        throw Error("Truncated Studio capture");
      function measure(ctx, x, y) {
        const data = ctx.getImageData(x, y, width, height).data;
        let ink = 0,
          start = width,
          end = -1,
          center = 0;
        for (let i = 0; i < data.length; i += 4) {
          const col = (i / 4) % width,
            raw = (data[i] + data[i + 1] + data[i + 2]) / 765,
            value = config.light ? 1 - raw : raw;
          ink += value;
          center += Math.floor(i / 4 / width) * value;
          if (value > 0.1) {
            start = Math.min(start, col);
            end = Math.max(end, col);
          }
        }
        if (!ink || start === 0 || end === width - 1)
          throw Error("Missing or clipped sample " + x + "," + y);
        return { data, ink, width: end - start + 1, center: center / ink };
      }
      return sizes.flatMap((css, row) =>
        weights.map((weight, k) => {
          const xs = texts.map((_, i) => (k * texts.length + i) * width);
          const target = xs.map((x) => measure(browser, x, row * height));
          const candidates = [];
          for (const [column, nativeWeight] of weights.entries())
            for (let px = min; px <= max; px++) {
              const samples = texts.map((_, i) => {
                const x = (column * texts.length + i) * width;
                return measure(native, left + x, top + (px - min) * height);
              });
              const mean = (f) =>
                samples.reduce((sum, s, i) => sum + f(s, target[i]), 0) /
                samples.length;
              // Studio samples already include a -1px baseline correction.
              const shiftedError = (dy) =>
                mean((s, t) => {
                  let total = 0;
                  for (let i = 0; i < s.data.length; i += 4)
                    for (let k = 0; k < 3; k++)
                      total +=
                        Math.abs(
                          (s.data[i + k - dy * width * 4] ??
                            (config.light ? 255 : 0)) - t.data[i + k],
                        ) / 765;
                  return total;
                });
              candidates.push({
                nativeWeight,
                px,
                error: shiftedError(0),
                unpaddedError: shiftedError(1),
                raisedError: shiftedError(-1),
                widthError: mean((s, t) => Math.abs(s.width - t.width)),
                inkRatio: mean((s, t) => s.ink / t.ink),
                baselineDelta: mean((s, t) => s.center - t.center),
              });
            }
          return {
            css,
            weight,
            target: target.map(({ data, ...metrics }) => metrics),
            candidates,
          };
        }),
      );
    },
    {
      config,
      images: [web, readFileSync(dir + "/native.png")].map((b) =>
        b.toString("base64"),
      ),
    },
  );
  writeFileSync(dir + "/report.json", JSON.stringify(report, null, 2));
  console.log("css weight native error widthError inkRatio baselineDelta");
  for (const r of report.filter((r) => [12, 14, 16].includes(r.css))) {
    const c = r.candidates.find(
      (n) =>
        n.nativeWeight === r.weight && n.px === Math.round(r.css * 1.26 - 1),
    );
    console.log(
      r.css,
      r.weight,
      c.px,
      c.error.toFixed(1),
      c.widthError,
      c.inkRatio.toFixed(2),
      c.baselineDelta.toFixed(2),
    );
  }
} finally {
  await browser.close();
}
