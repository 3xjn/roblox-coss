import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { browserBundle, documentHTML, fonts } from "../tools/browser.mjs";
const ids = [1, 2, 3, 4, 5].map((i) => "p-scroll-area-" + i);
const { css, code } = await browserBundle(
  ids,
  `const offsets=[[100,100],[100,390],[500,100],[890,100],[890,390]];
createRoot(document.querySelector("main")).render(Object.entries(items).map(([name,Demo],i)=><section key={name} data-id={name} style={{position:"absolute",width:344,left:offsets[i][0],top:offsets[i][1]}}><Demo/></section>));`,
);
const b = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const p = await b.newPage({ viewport: { width: 1517, height: 679 } });
  p.setDefaultTimeout(3000);
  await p.setContent(documentHTML("dark", await fonts(), css));
  await p.addScriptTag({ content: code });
  await p.locator("[data-slot=scroll-area-thumb]").last().waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  await p.screenshot({ path: "dist/scroll-browser.png" });
  for (const id of ids) {
    const scope = p.locator("[data-id=" + id + "]");
    const panel = scope.locator("[data-slot=scroll-area-viewport]");
    const bars = await scope.locator("[data-slot=scroll-area-scrollbar]").all();
    assert.equal(bars.length, id === ids[2] ? 2 : 1);
    for (const bar of bars) {
      const horizontal =
        (await bar.getAttribute("data-orientation")) === "horizontal";
      const track = await bar.boundingBox();
      const thumb = await bar
        .locator("[data-slot=scroll-area-thumb]")
        .boundingBox();
      const x = thumb.x + thumb.width / 2,
        y = thumb.y + thumb.height / 2;
      await p.mouse.move(x, y);
      await p.waitForTimeout(250);
      assert.equal(await bar.evaluate((n) => getComputedStyle(n).opacity), "1");
      await p.mouse.down();
      await p.mouse.move(
        x + track.width - thumb.width + (horizontal ? 2 : 0),
        y + track.height - thumb.height + (horizontal ? 0 : 2),
        { steps: 12 },
      );
      await p.mouse.up();
      await p.waitForTimeout(150);
      const remaining = await panel.evaluate(
        (el, h) =>
          h
            ? el.scrollWidth - el.clientWidth - el.scrollLeft
            : el.scrollHeight - el.clientHeight - el.scrollTop,
        horizontal,
      );
      assert.ok(Math.abs(remaining) < 3, id + " remaining " + remaining);
    }
    console.log(id, "passed");
  }
} finally {
  await b.close();
}
