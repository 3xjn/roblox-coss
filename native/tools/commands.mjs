import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

function descendants(n) {
  return [n, ...n.children.flatMap(descendants)];
}
function find(n, slot) {
  const found = descendants(n).find((c) => c.slot === slot);
  if (!found) throw Error("Missing " + slot);
  return found;
}
export async function captureCommands(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = ["p-command-1"];
  const { code, css } = await browserBundle(
    ids,
    `
 import {groupedItems} from "@/registry/default/particles/p-command-1";
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>));return groupedItems};
 `,
  );
  const result = {};
  async function mode(theme, width) {
    const out = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.setContent(
        documentHTML(theme, faces, css + "main{width:320px}"),
      );
      await page.addScriptTag({ content: code });
      for (const id of ids) {
        if (!inventory.examples[id]) throw Error(id);
        const data = await page.evaluate((id) => window.show(id), id);
        await settle(page);
        const slot = (s) => page.locator("[data-slot=" + s + "]");
        const button = slot("command-dialog-trigger"),
          popup = slot("command-dialog-popup");
        const trigger = await button.evaluate(inspect);
        geometry(trigger, trigger, trigger.bounds, trigger.bounds);
        await button.hover();
        await settle(page);
        const hover = await button.evaluate(inspect);
        await page.mouse.move(1, 700);
        await page.keyboard.press("Control+j");
        await popup.waitFor({ timeout: 3000 });
        await settle(page);
        const view = await popup.evaluate(inspect);
        await attachIcons(popup, view);
        const backdrop = await slot("command-dialog-backdrop").evaluate(
          inspect,
        );
        const viewport = await slot("command-dialog-viewport").evaluate(
          inspect,
        );
        const tint = await popup.evaluate(
          (el) => getComputedStyle(el, "::before").backgroundColor,
        );
        const overlay = await popup.evaluate((el, color) => {
          const c = document.createElement("canvas").getContext("2d");
          c.fillStyle = color;
          c.fillRect(0, 0, 1, 1);
          return [...c.getImageData(0, 0, 1, 1).data];
        }, tint);
        const resize = (w) =>
          popup.evaluate((el, w) => (el.style.width = w ? w + "px" : ""), w);
        await resize(view.bounds[2] - 32);
        await settle(page);
        const small = await popup.evaluate(inspect);
        geometry(view, small, view.bounds, small.bounds);
        await resize(0);
        const [head, panel, foot] = view.children;
        const list = find(panel, "command-list"),
          first = find(list, "command-item");
        await page.keyboard.press("ArrowDown");
        await settle(page);
        const cold = await slot("command-item").first().evaluate(inspect);
        const hot = structuredClone(first);
        first.style = cold.style;
        for (const group of list.children.filter(
          (c) => c.slot === "command-group",
        )) {
          const [title, ...rows] = group.children;
          title.style.inlineText = true;
          const items = data.find((g) => g.value === title.text).items;
          if (items.length !== rows.length) throw Error(id + " row count");
          rows.forEach((row, i) => {
            const label = row.children[0];
            if (items[i].label !== label.text) throw Error(id + " row order");
            row.terms = [items[i].value];
            label.style.inlineText = true;
          });
        }
        const field = find(head, "autocomplete-input");
        const narrow = find(small, "autocomplete-input");
        geometry(field, narrow, view.bounds, small.bounds);
        find(head, "input-control").children = [];

        const mask = await slot("scroll-area-viewport").evaluate(
          (n) => getComputedStyle(n).maskImage,
        );
        const fade = mask.match(/calc\(100% - ([\d.]+)px\)/);
        if (!fade) throw Error("Expected command scroll fade: " + mask);
        const input = slot("autocomplete-input");
        await input.fill("zzzzzz");
        await settle(page);
        const empty = await slot("command-empty").evaluate(inspect);
        empty.x = [0, panel.style.sides[3]];
        empty.y = panel.style.sides[0];
        empty.w = [1, -panel.style.sides[1] - panel.style.sides[3]];
        const cap = await popup.evaluate((n) =>
          parseFloat(getComputedStyle(n).maxHeight),
        );
        const metrics = {
          fade: Number(fade[1]),
          margin: viewport.style.x,
          top: view.bounds[1] / 800,
          limit: view.style.maxWidth,
          cap,
          gutter: find(panel, "scroll-area-viewport").style.pr,
          pad: list.style.y,
          inset: list.style.x,
          gap:
            find(list, "command-separator").y -
            list.children[0].y -
            list.children[0].style.height,
        };
        const fill = structuredClone(view);
        fill.children = [];
        fill.style.bg = overlay;
        fill.style.sides = [0, 0, 0, 0];
        fill.style.radius = view.style.radius - view.style.border;
        view.metrics = metrics;
        out[id] = { trigger, hover, view, hot, empty, backdrop, fill, field };
        await page.keyboard.press("Escape");
        await settle(page);
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/commands.json", JSON.stringify(result));
  return result;
}
