import { chromium } from "playwright-core";
import { mkdir, readdir, writeFile } from "node:fs/promises";
const dir = "dist/reference";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
const page = await browser.newPage({
  viewport: { width: 1517, height: 679 },
  colorScheme: "dark",
});
const report = {};
try {
  for (const file of (await readdir("../upstream")).filter((x) =>
    x.endsWith(".tsx"),
  )) {
    const name = file.slice(0, -4);
    if (name === "sidebar") {
      report[name] = {
        source: "../upstream/sidebar.tsx",
        image: "dist/sidebar.png",
      };
      continue;
    }
    const url = "https://coss.com/ui/docs/components/" + name;
    try {
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 16000,
      });
      if (!response.ok()) throw Error(String(response.status()));
      let preview = page.locator('[data-slot="preview"]:visible').first();
      await preview.waitFor({ timeout: 4000 });
      await preview.scrollIntoViewIfNeeded();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(650);
      if (name === "command") {
        await preview
          .getByText("Open Command Palette", { exact: false })
          .first()
          .click({ timeout: 4000 });
        preview = page.locator('[data-slot="command-dialog-popup"]').first();
        await page.waitForTimeout(450);
      }
      await preview.screenshot({
        path: dir + "/" + name + ".png",
        timeout: 5500,
        animations: "disabled",
      });
      report[name] = {
        url,
        ...(await preview.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return {
            width: r.width,
            height: r.height,
            text: el.innerText,
            slots: [...el.querySelectorAll("[data-slot]")].map((n) => {
              const rect = n.getBoundingClientRect();
              const c = getComputedStyle(n);
              return {
                slot: n.dataset.slot,
                x: rect.x - r.x,
                y: rect.y - r.y,
                width: rect.width,
                height: rect.height,
                bg: c.backgroundColor,
                color: c.color,
                fontSize: c.fontSize,
                fontWeight: c.fontWeight,
                radius: c.borderRadius,
              };
            }),
          };
        })),
      };
    } catch (e) {
      report[name] = { url, error: e.message.split("\n")[0] };
    }
    await writeFile(dir + "/index.json", JSON.stringify(report, null, 2));
  }
} finally {
  await browser.close();
}
console.log(
  Object.keys(report).length,
  Object.entries(report)
    .filter(([, v]) => v.error)
    .map(([k]) => k),
);
