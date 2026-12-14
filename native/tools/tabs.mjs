import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";

// Fit each box against its containing block. Measure a second parent width
// independently of viewport media queries to distinguish fill and centering.
export function geometry(node, other, a, b) {
  if (
    node.slot !== other.slot ||
    node.text !== other.text ||
    node.children.length !== other.children.length
  )
    throw Error("Changing parent width altered the tree at " + node.slot);
  const rect = node.bounds,
    r = other.bounds;
  const deltaWidth = b[2] - a[2];
  function dim(x, y) {
    const slope = Math.abs(deltaWidth) < 0.05 ? 0 : (y - x) / deltaWidth;
    const scale = Math.round(slope * 1000) / 1000;
    return [scale, Math.round((x - scale * a[2]) * 64) / 64];
  }
  node.x = dim(rect[0] - a[0], r[0] - b[0]);
  node.w = dim(rect[2], r[2]);
  node.y = rect[1] - a[1];
  node.children.forEach((child, i) =>
    geometry(child, other.children[i], rect, r),
  );
}
function allTabs(root) {
  const list = [];
  function walk(node) {
    if (node.role === "tab") list.push(node);
    node.children.forEach(walk);
  }
  walk(root);
  return list;
}
export async function settle(page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    for (const anim of document.getAnimations())
      if (anim.effect.getTiming().iterations !== Infinity) anim.finish();
  });
}
export async function captureTabs(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const names = Object.keys(inventory.examples).filter((n) =>
    /^p-tabs-\d+$/.test(n),
  );
  const { code, css } = await browserBundle(
    names,
    `
  import {flushSync} from "react-dom";
  const root=createRoot(document.querySelector("main"));
  window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
 `,
  );
  const out = {};
  async function mode(theme, width) {
    const key = theme + (width === 390 ? "compact" : "wide");
    const results = (out[key] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(3000);
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const root = page.locator("[data-slot=tabs]");
      const tabs = root.locator("[role=tab]");
      const clear = () => page.mouse.move(width - 1, 790);
      const selected = () =>
        tabs.evaluateAll((nodes) =>
          nodes.findIndex((n) => n.getAttribute("aria-selected") === "true"),
        );
      const measure = async () => {
        await settle(page);
        const view = await root.evaluate(inspect);
        const narrow = width - 64;
        await page.evaluate(
          (w) => (document.querySelector("main").style.width = w + "px"),
          narrow,
        );
        const other = await root.evaluate(inspect);
        await page.evaluate(
          () => (document.querySelector("main").style.width = ""),
        );
        geometry(view, other, [0, 0, width, 800], [0, 0, narrow, 800]);
        return view;
      };
      for (const name of names) {
        try {
          await clear();
          await page.evaluate(async (n) => {
            window.show(n);
            await document.fonts.ready;
          }, name);
          await root.waitFor();
          const count = await tabs.count(),
            initial = await selected();
          if (count < 2 || initial < 0) throw Error("Expected a selected tab");
          const vertical =
            (await root.getAttribute("data-orientation")) === "vertical";
          const views = [],
            tips = [];
          const inactive = [],
            active = [];
          for (let i = 0; i < count; i++) {
            const tab = tabs.nth(i);
            if (i !== initial) {
              await tab.hover();
              await settle(page);
              inactive[i] = await tab.evaluate(inspect);
            }
            await tab.click();
            await clear();
            if ((await selected()) !== i)
              throw Error("selection " + i + " did not activate");
            const view = await measure();
            if (i === 0) await attachIcons(root, view);
            views.push(view);
            await page.screenshot({
              path: "dist/particles/" + name + "-" + key + "-" + i + ".png",
            });
            await tab.hover();
            await settle(page);
            active[i] = await tab.evaluate(inspect);
            if (inventory.examples[name].components.includes("tooltip")) {
              const tip = page.locator("[data-slot=tooltip-popup]");
              await tip.waitFor();
              await settle(page);
              tips[i] = await tip.evaluate(inspect);
            }
          }
          await tabs.nth(initial).hover();
          await settle(page);
          inactive[initial] = await tabs.nth(initial).evaluate(inspect);
          await clear();
          for (const [i, view] of views.entries()) {
            allTabs(view).forEach((n, j) => {
              n.hover = i === j ? active[j] : inactive[j];
            });
          }
          await tabs.first().focus();
          await page.keyboard.press(vertical ? "ArrowDown" : "ArrowRight");
          await settle(page);
          const followsFocus = (await selected()) === 1;
          results[name] = { initial, vertical, views, tips, followsFocus };
        } catch (e) {
          throw Error(name + " " + key + " " + e.message, { cause: e });
        }
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((theme) =>
      [1024, 390].map((width) => mode(theme, width)),
    ),
  );
  writeFileSync("dist/tabs.json", JSON.stringify(out));
  writeProbe(out);
  return out;
}

// Independent of the Rust layout compiler. Use original Chromium rectangles.
export function writeProbe(captures) {
  const fixtures = {};
  for (const [mode, examples] of Object.entries(captures)) {
    const cases = (fixtures[mode] = {});
    for (const [name, { views, vertical }] of Object.entries(examples)) {
      cases[name] = {
        vertical,
        states: views.map((view) => {
          const nodes = allTabs(view);
          const wrapper = view.children[0];
          const strip =
            wrapper.role === "tablist" ? wrapper : wrapper.children[0];
          const panel = view.children.find((n) => n.role === "tabpanel");
          const indicator = strip.children.find(
            (n) => n.slot === "tab-indicator",
          );
          return {
            indicator: indicator.bounds,
            list: strip.bounds,
            root: view.bounds,
            buttons: nodes.map((n) => n.bounds),
            panel: panel.children[0].text,
          };
        }),
      };
    }
  }
  const code = readFileSync("tests/tabs.luau", "utf8");
  writeFileSync(
    "dist/tabs.luau",
    code.replace(
      "-- REFERENCE",
      () =>
        `local cases=game:GetService("HttpService"):JSONDecode([=[${JSON.stringify(fixtures)}]=])`,
    ),
  );
}
