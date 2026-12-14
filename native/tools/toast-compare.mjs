import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML, fonts, settle } from "./browser.mjs";
const { code, css } = await browserBundle(
  ["p-toast-2", "p-toast-9", "p-toast-8", "p-toggle-8"],
  `
import {ToastProvider,AnchoredToastProvider} from "@/registry/default/ui/toast";
const Demo=items[window.demo];
const Provider=["p-toast-8","p-toggle-8"].includes(window.demo)?AnchoredToastProvider:ToastProvider;
createRoot(document.querySelector("main")).render(<Provider><Demo/></Provider>);`,
);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 679 },
  });
  const states = ["collapsed", "expanded", "cancelled", "anchored", "bookmark"];
  const chosen = process.argv[2];
  if (chosen && !states.includes(chosen))
    throw Error("Unknown toast state " + chosen);
  for (const state of chosen ? [chosen] : states) {
    const dir = "dist/toast-grid/" + state;
    mkdirSync(dir, { recursive: true });
    const anchored = state === "anchored" || state === "bookmark";
    const test = readFileSync(
      anchored ? "tests/anchored-toasts.luau" : "tests/toasts.luau",
      "utf8",
    ).replace(
      "local snapshot = nil",
      "local snapshot = " + JSON.stringify(state),
    );
    execFileSync(
      "stud",
      [
        "exec",
        "-p",
        "dist/native.rbxlx",
        "--play",
        "--timeout",
        "100s",
        "--snap",
        dir + "/native.png",
        "-",
      ],
      { input: test, timeout: 120000 },
    );
    await page.goto("about:blank");
    await page.setContent(
      documentHTML(
        "dark",
        await fonts(),
        css +
          (anchored
            ? "main{position:absolute;left:430px;top:250px;width:256px;display:flex}"
            : "main{width:256px}"),
      ),
    );
    await page.evaluate(
      (id) => (window.demo = id),
      state === "bookmark"
        ? "p-toggle-8"
        : anchored
          ? "p-toast-8"
          : state === "cancelled"
            ? "p-toast-9"
            : "p-toast-2",
    );
    await page.addScriptTag({ content: code });
    for (const i of anchored || state === "cancelled" ? [0] : [0, 1, 2]) {
      await page.locator("main button").nth(i).click({ timeout: 3000 });
      await settle(page);
    }
    if (anchored) {
      await page.mouse.move(205, 150);
      await page.locator("[data-slot=toast-popup]").waitFor({ timeout: 4000 });
    }
    if (state === "cancelled") {
      await page.locator("[data-slot=toast-action]").click({ timeout: 3000 });
      await page.mouse.move(20, 200);
      await page
        .getByText("Cancelled", { exact: true })
        .waitFor({ timeout: 3000 });
    }
    if (state === "expanded")
      await page.locator("[role=dialog]").first().hover();
    await page.waitForTimeout(650);
    const reference = await page.screenshot({ path: dir + "/browser.png" });
    const result = await page.evaluate(
      async ({ images, anchored }) => {
        const w = 420,
          h = 300;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const data = [];
        for (const src of images) {
          const img = new Image();
          img.src = "data:image/png;base64," + src;
          await img.decode();
          if (img.width < w || img.height < h)
            throw Error("Truncated toast capture");
          if (anchored) ctx.drawImage(img, -260, -120);
          else ctx.drawImage(img, w - img.width, h - img.height);
          data.push(ctx.getImageData(0, 0, w, h).data);
        }
        let changed = 0,
          over10 = 0;
        const diff = ctx.createImageData(w, h);
        for (let i = 0; i < data[0].length; i += 4) {
          let d = 0;
          for (let j = i; j < i + 3; j++)
            d = Math.max(d, Math.abs(data[0][j] - data[1][j]));
          if (d) changed++;
          if (d > 10) over10++;
          diff.data.set([Math.min(255, d * 3), d, d, 255], i);
        }
        ctx.putImageData(diff, 0, 0);
        return { changed, over10, png: canvas.toDataURL().split(",")[1] };
      },
      {
        anchored,
        images: [reference, readFileSync(dir + "/native.png")].map((b) =>
          b.toString("base64"),
        ),
      },
    );
    writeFileSync(dir + "/diff.png", Buffer.from(result.png, "base64"));
    console.log({ state, changed: result.changed, over10: result.over10 });
  }
} finally {
  await browser.close();
}
