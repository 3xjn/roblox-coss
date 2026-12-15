import { readFileSync } from "node:fs";
import { registry } from "./registry.mjs";
import { geometry, settle } from "./tabs.mjs";

// Use the actual live list rather than interpreting arrays and JSX branches.
export async function suggestions(page, id, box, inspect, attachIcons) {
  const src = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const triggers = [
    ...new Set([...src.matchAll(/character: "(.)"/g)].map((m) => m[1])),
  ];
  if (!triggers.length) return;
  const prefix = src.includes("startsWith(item.label, query)");
  const menus = [];
  for (const trigger of triggers) {
    await box.fill("");
    await box.focus();
    await page.keyboard.type(trigger);
    const popup = page.locator("[data-slot=composer-popup]"),
      items = popup.locator("[data-slot=composer-item]");
    await items.first().waitFor();
    await settle(page);
    const surface = await popup.evaluate(inspect);
    const composer = await page.locator("[data-slot=composer]").boundingBox();
    const gap = surface.bounds[1] - composer.y - composer.height;
    if (gap < 0) throw Error("Expected popup below top fixture");
    const hot = await items.first().evaluate(inspect);
    await box.press("ArrowDown");
    await settle(page);
    const idle = await items.first().evaluate(inspect);
    if (String(hot.style.bg) === String(idle.style.bg))
      throw Error("Missing composer highlight");
    const rows = [];
    for (let i = 0; i < (await items.count()); i++) {
      const item = items.nth(i);
      const row = await item.evaluate(inspect);
      await attachIcons(item, row);
      geometry(row, row, row.bounds, row.bounds);
      const layers = [];
      function visit(n, opacity) {
        n.style.opacity *= opacity;
        if (n.text || n.runs) {
          n.x = [0, n.bounds[0] - row.bounds[0]];
          n.y = n.bounds[1] - row.bounds[1];
          layers.push(n);
        }
        n.children.forEach((c) => visit(c, n.style.opacity));
      }
      if (row.text) {
        // A bare text node follows the same content inset as a label span.
        row.x = [0, row.style.x];
        row.w = [1, -row.style.x - row.style.pr];
        row.y = 0;
        row.style = { ...row.style, bg: [0, 0, 0, 0], radius: 0 };
        layers.push(row);
      } else visit(row, 1);
      const label = layers.find((n) => n.text).text;
      rows.push({
        label,
        search: label.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
        layers,
      });
    }
    const inset = hot.bounds[0] - surface.bounds[0];
    const height = hot.bounds[3];
    const max = surface.bounds[3];
    const scrollbar = await popup
      .locator("[data-slot=scroll-area-scrollbar]")
      .count();
    for (const n of [surface, hot, idle]) {
      n.text = "";
      n.children = [];
      n.x = [0, 0];
      n.w = [1, 0];
      n.y = 0;
    }
    menus.push({
      trigger,
      prefix,
      gap,
      inset,
      height,
      max,
      scrollbar: scrollbar ? surface.bounds[2] - 2 * inset - hot.bounds[2] : 0,
      surface,
      hot,
      idle,
      rows,
    });
    await box.press("Enter");
    await settle(page);
    const value = await box.innerText();
    if (value.trim() !== trigger + rows[1].label)
      throw Error("Unexpected composer insertion " + value);
    await box.press("Enter");
    await settle(page);
    if ((await box.innerText()).trim()) throw Error("Draft not cleared");
  }
  return menus;
}
