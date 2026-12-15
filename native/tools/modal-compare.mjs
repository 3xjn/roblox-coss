import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML, fonts } from "./browser.mjs";

// Compare only the popup. The two apps behind the backdrop are different.
const [mode, family, variant] = process.argv.slice(2);
const samples = {
  switch: { time: 7, copy: 7 },
  dialog: { default: 1, menu: 2, nested: 3, compose: 4, terms: 5, bare: 6 },
  group: { forks: 11 },
  popover: { feedback: 1, notifications: 2, shared: 3, booking: 4 },
  drawer: {
    default: 1,
    plain: 2,
    right: 3,
    scroll: 6,
    nested: 7,
    nestedInset: 8,
    responsive: 12,
    snap: 9,
    menu: 11,
    chat: 15,
    composer: 3,
    "profile-Default footer": 10,
    "profile-Bare footer": 10,
    ...Object.fromEntries(
      ["Right", "Left", "Top", "Bottom"].flatMap((side) => [
        ["inset-" + side, 4],
        ["straight-" + side, 5],
      ]),
    ),
  },
  sheet: { default: 1, inset: 2, Right: 3, Left: 3, Top: 3, Bottom: 3 },
};
if (
  !/^(dark|light)(wide|compact)$/.test(mode) ||
  !Object.hasOwn(samples, family) ||
  !Object.hasOwn(samples[family], variant)
)
  throw Error("Expected mode, family and variant, e.g. darkwide sheet inset");
const chat = family === "drawer" && ["chat", "composer"].includes(variant);
const id =
  "p-" +
  (chat && variant === "composer" ? "composer" : family) +
  "-" +
  samples[family][variant];
const out = "dist/modal/" + mode + "/" + family + "-" + variant;
mkdirSync(out, { recursive: true });
const schedule = family === "switch";
const grouped = ["forks", "booking", "shared"].includes(variant);
const layered = ["nested", "nestedInset", "responsive"].includes(variant);
const fromMenu = family === "dialog" && variant === "menu";
const input = readFileSync(
  fromMenu
    ? "tests/menu-dialog.luau"
    : variant === "compose"
      ? "tests/compose-dialog.luau"
      : layered
        ? "tests/nested-overlays.luau"
        : chat
          ? "tests/chat-drawers.luau"
          : grouped
            ? "tests/joined.luau"
            : schedule
              ? "tests/schedule-views.luau"
              : variant === "terms" || variant === "menu"
                ? "tests/panel-overlays.luau"
                : "tests/" + family + "s.luau",
  "utf8",
).replace(
  "local snapshot = nil",
  `local snapshot = "${mode}/${layered ? id : variant}"`,
);
const output = execFileSync(
  "stud",
  [
    "exec",
    "-p",
    "dist/native.rbxlx",
    "--play",
    "--timeout",
    "90s",
    "--snap",
    out + "/native.png",
    "-",
  ],
  { input, encoding: "utf8", timeout: 110000 },
);
const info = JSON.parse(
  output.split("\n").find((s) => s.startsWith("{") && s.includes('"screen"')),
);
const pair = (s) => s.split(",").map(Number);
const [width, height] = pair(info.viewport);
const { css, code } = await browserBundle(
  [id],
  `const Demo=items["${id}"];createRoot(document.querySelector('main')).render(<Demo/>);`,
);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(4000);
  await page.setContent(
    documentHTML(
      mode.startsWith("light") ? "light" : "dark",
      await fonts(),
      css,
    ),
  );
  await page.addScriptTag({ content: code });
  if (family === "popover" || grouped) {
    const [x, y] = pair(info.trigger);
    await page.locator("main").evaluate(
      (node, [x, y]) => {
        Object.assign(node.style, {
          position: "absolute",
          left: x + "px",
          top: y + "px",
          width: "max-content",
        });
      },
      [x, y],
    );
  }
  const slot =
    variant === "responsive" && width >= 800
      ? "dialog"
      : grouped
        ? "popover"
        : schedule
          ? variant === "time"
            ? "combobox"
            : "popover"
          : family;
  const trigger = page.locator("[data-slot=" + slot + "-trigger]");
  if (fromMenu) {
    await page.locator("[data-slot=menu-trigger]").click();
    await page.getByRole("menuitem").click();
  } else if (family === "drawer" && variant.includes("-"))
    await page
      .getByRole("button", { name: variant.split("-")[1], exact: true })
      .click();
  else if (family === "sheet" && samples[family][variant] === 3)
    await page
      .getByRole("button", { name: "Open " + variant, exact: true })
      .click();
  else if (schedule || variant === "shared") await trigger.first().click();
  else await trigger.click();
  const panel = page.locator("[data-slot=" + slot + "-popup]");
  if (layered && variant !== "responsive") {
    const depth = id === "p-drawer-7" ? 3 : 2;
    for (let i = 1; i < depth; i++) {
      await panel
        .nth(i - 1)
        .locator("[data-slot=" + slot + "-trigger]")
        .click();
      await panel.nth(i).waitFor();
    }
  }
  const popup =
    schedule && variant === "time" ? panel.locator("..") : panel.last();
  await popup.waitFor();
  await page.mouse.move(width - 1, 1);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(family === "drawer" ? 600 : 400);
  const box = await popup.boundingBox();
  const reference = await page.screenshot({ path: out + "/browser.png" });
  const [x, y] = pair(info.pos);
  const [nx, ny] = pair(info.screen),
    [nw, nh] = pair(info.size);
  const result = await page.evaluate(
    async ({ images, box, nx, ny, nw, nh, clipHeight }) => {
      const w = Math.min(nw, Math.round(box.width)),
        h = Math.min(nh, Math.round(box.height), clipHeight);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const data = [];
      for (const [i, source] of images.entries()) {
        const img = new Image();
        img.src = "data:image/png;base64," + source;
        await img.decode();
        const x = Math.round(i ? nx : box.x),
          y = Math.round(i ? ny : box.y);
        if (x < 0 || y < 0 || x + w > img.width || y + h > img.height)
          throw Error("Truncated popup");
        ctx.drawImage(img, -x, -y);
        data.push(ctx.getImageData(0, 0, w, h).data);
      }
      let changed = 0,
        over10 = 0,
        peak = 0;
      for (let i = 0; i < data[0].length; i += 4) {
        let delta = 0;
        for (let j = i; j < i + 3; j++)
          delta = Math.max(delta, Math.abs(data[0][j] - data[1][j]));
        if (delta > 0) changed++;
        if (delta > 10) over10++;
        peak = Math.max(peak, delta);
      }
      return { pixels: w * h, changed, over10, peak };
    },
    {
      images: [reference, readFileSync(out + "/native.png")].map((b) =>
        b.toString("base64"),
      ),
      box,
      clipHeight:
        variant === "snap" ? height - Math.max(y, Math.round(box.y)) : nh,
      nx,
      ny,
      nw,
      nh,
    },
  );
  const report = {
    id,
    mode,
    variant,
    browser: box,
    native: { x, y, width: nw, height: nh },
    screenOrigin: [nx, ny],
    overlap: result,
  };
  writeFileSync(out + "/diff.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
