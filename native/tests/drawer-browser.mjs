import { chromium } from "playwright-core";
import { browserBundle, documentHTML, fonts } from "../tools/browser.mjs";
import assert from "node:assert/strict";

// Replay the same mouse paths as tests/drawers.luau against pinned Base UI.
const ids = [
  "p-drawer-1",
  "p-drawer-4",
  "p-drawer-6",
  "p-drawer-9",
  "p-drawer-10",
];
const { code, css } = await browserBundle(
  ids,
  `const Demo=items[window.id];createRoot(document.querySelector("main")).render(<Demo/>);`,
);
const faces = await fonts();
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  for (const id of ids) {
    const page = await browser.newPage({
      viewport: { width: 1024, height: 679 },
    });
    page.setDefaultTimeout(3000);
    await page.setContent(documentHTML("dark", faces, css));
    await page.evaluate((id) => (window.id = id), id);
    await page.addScriptTag({ content: code });
    const popup = page.locator("[data-slot=drawer-popup]");
    async function swipe(from, delta, close, target) {
      const start = await popup.boundingBox();
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.waitForTimeout(80);
      await page.mouse.move(from[0] + delta[0], from[1] + delta[1], {
        steps: 6,
      });
      await page.waitForTimeout(80);
      const moved = await popup.boundingBox();
      assert.ok(
        Math.abs(moved.x - start.x - (delta[0] * 5) / 6) < 3 &&
          Math.abs(moved.y - start.y - (delta[1] * 5) / 6) < 3,
        JSON.stringify({ start, moved, delta }),
      );
      await page.mouse.up();
      if (close) await popup.waitFor({ state: "detached" });
      else {
        await page.waitForTimeout(540);
        const settled = await popup.boundingBox();
        assert.ok(Math.abs(settled.y - (target ?? start.y)) < 1);
      }
    }
    const labels =
      id === "p-drawer-10"
        ? ["Default footer", "Bare footer"]
        : id === ids[1]
          ? ["Right", "Left"]
          : [null];
    for (const button of labels) {
      await (
        button
          ? page.getByRole("button", { name: button, exact: true })
          : page.locator("main button")
      ).click();
      await popup.waitFor();
      await page.waitForTimeout(550);
      if (id === "p-drawer-10") {
        const input = popup.locator("input").first();
        const cancel = popup.getByRole("button", { name: "Cancel" });
        assert.equal(await input.inputValue(), "Margaret Welsh");
        await input.fill("Edited profile");
        await popup.getByRole("button", { name: "Save" }).click();
        await page.waitForTimeout(500);
        assert.equal(await input.inputValue(), "Edited profile");
        await cancel.click();
        await popup.waitFor({ state: "detached" });
        await page.getByRole("button", { name: button, exact: true }).click();
        await popup.waitFor();
        assert.equal(await input.inputValue(), "Margaret Welsh");
        await cancel.click();
        await popup.waitFor({ state: "detached" });
      } else if (id === ids[3]) {
        const edge = async () => {
          const panel = await page
            .locator("[data-slot=scroll-area-viewport]")
            .boundingBox();
          assert.equal(panel.y + panel.height, 679);
        };
        assert.equal((await popup.boundingBox()).y, 379);
        await edge();
        await swipe([512, 395], [0, -300], false, 8);
        await edge();
        await swipe([512, 24], [0, 300], false, 379);
        await edge();
        await swipe([512, 395], [0, 200], true);
      } else if (button) {
        const header = await page
          .locator("[data-slot=drawer-header]")
          .boundingBox();
        const dir = button === "Right" ? 1 : -1;
        await swipe(
          [
            header.x + header.width / 2 - 125 * dir,
            header.y + header.height / 2,
          ],
          [300 * dir, 0],
          true,
        );
      } else if (id === ids[0]) {
        const handle = await page
          .locator("[data-slot=drawer-bar]")
          .boundingBox();
        const from = [
          handle.x + handle.width / 2,
          handle.y + handle.height / 2,
        ];
        await swipe(from, [0, 20], false);
        await swipe(from, [0, 108], true);
      } else {
        const footer = page.locator("[data-slot=drawer-footer]");
        const before = await footer.boundingBox();
        const scroll = page.locator("[data-slot=scroll-area-viewport]");
        assert.equal(await scroll.evaluate((el) => el.scrollHeight), 2708);
        await scroll.evaluate((el) => (el.scrollTop = el.scrollHeight));
        await page.waitForTimeout(120);
        assert.ok(await scroll.evaluate((el) => el.scrollTop > 2000));
        assert.deepEqual(await footer.boundingBox(), before);
      }
    }
    console.log(id, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
