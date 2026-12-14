import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { paintCardFrame } from "./tables.mjs";
import { intervals, prepare } from "./content.mjs";
import { captureSelects } from "./selects.mjs";
import { geometry, settle } from "./tabs.mjs";

// Fit relative option geometry using the two actual CSS trigger and popup widths.
function fitSelect(s, t) {
  const a = s.base.bounds,
    b = t.base.bounds;
  s.decor = [];
  for (const [n, m] of [
    [s.base, t.base],
    ...s.values.map((n, i) => [n, t.values[i]]),
  ]) {
    geometry(n, m, n.bounds, m.bounds);
    n.y = 0;
  }
  const p = s.panel,
    q = t.panel;
  const slope = (q.bounds[2] - p.bounds[2]) / (b[2] - a[2]);
  p.w = [slope, p.bounds[2] - slope * a[2]];
  const inner = (n) => [0, 0, n.bounds[2] - 2 * n.style.border, n.style.height];
  s.rows.forEach((n, i) => {
    const { x, y } = n;
    geometry(n, t.rows[i], inner(p), inner(q));
    n.x = x;
    n.y = y;
  });
}
const flat = (n) => [n, ...n.children.flatMap(flat)];
export async function captureCards(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) => id.startsWith("p-card-") && !["p-card-2", "p-card-3"].includes(id),
  );
  const forms = ids.filter((id) =>
    inventory.examples[id].components.includes("select"),
  );
  const selects = await captureSelects(
    browser,
    faces,
    inventory,
    inspect,
    attachIcons,
    forms,
  );
  const large = await captureSelects(
    browser,
    faces,
    inventory,
    inspect,
    attachIcons,
    forms,
    {},
    320,
  );
  const { code, css } = await browserBundle(
    ids,
    `import {flushSync} from "react-dom";const root=createRoot(document.querySelector("main"));window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))}`,
  );
  const out = {};
  async function capture(mode) {
    const width = mode.endsWith("wide") ? 1024 : 390;
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const groups = (out[mode] = {});
    try {
      page.setDefaultTimeout(4000);
      await page.setContent(
        documentHTML(mode.startsWith("dark") ? "dark" : "light", faces, css),
      );
      await page.addScriptTag({ content: code });
      const root = page.locator("main>:first-child"),
        main = page.locator("main");
      async function read(w) {
        await main.evaluate((el, w) => (el.style.width = w + "px"), w);
        const tree = prepare(await root.evaluate(inspect));
        // The select's visually hidden input only participates in browser form submission.
        for (const n of flat(tree))
          if (n.children.some((c) => c.slot === "select-trigger"))
            n.children = n.children.filter((c) => !c.style.editor);
        return tree;
      }
      for (const id of ids)
        try {
          await page.mouse.move(0, 750);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const input = root.locator("input[type=text][data-slot=input]");
          const count = await input.count();
          const action = root.locator("button:not([data-slot=select-trigger])");
          if (
            count !== Number(forms.includes(id)) ||
            (await action.count()) !== 1
          )
            throw Error("Unexpected card controls");
          const labels = await root
            .locator("label")
            .evaluateAll((ns) => ns.map((n) => n.control?.dataset.slot));
          const group = (groups[id] = {
            layouts: [],
            select: selects[mode][id],
          });
          if (group.select) fitSelect(group.select, large[mode][id]);
          const ranges = await root.evaluate(intervals);
          await read(320);
          await action.hover();
          await settle(page);
          const hover = await action.evaluate(inspect);
          await page.mouse.down();
          await settle(page);
          const press = await action.evaluate(inspect);
          await page.mouse.move(0, 750);
          await page.mouse.up();
          await action.blur();
          await settle(page);
          group.layouts = ranges.map(() => []);
          for (let state = 0; state <= count; state++) {
            if (state) {
              await input.focus();
              await settle(page);
            }
            for (const [j, [a, b]] of ranges.entries()) {
              const view = await read(b);
              await paintCardFrame(root, view);
              await attachIcons(root, view);
              const other = await read(a);
              geometry(view, other, [0, 0, b, 800], [0, 0, a, 800]);
              view.style.minContainer = a;
              let index = 0;
              for (const n of flat(view)) {
                if (n.tag === "label") {
                  const control = labels[index++];
                  if (control === "input") n.editorIndex = 0;
                  else if (control === "select-trigger") group.select.label = n;
                  else throw Error("Unbound form label");
                }
                if (
                  n.slot === "field" &&
                  n.children.some((c) => c.slot === "select-trigger")
                ) {
                  n.cardSelect = true;
                  group.select.base.y = n.children.find(
                    (c) => c.slot === "select-trigger",
                  ).y;
                }
                if (n.tag === "button" && n.slot !== "select-trigger") {
                  n.fieldAction = "button";
                  n.hover = hover;
                  n.press = press;
                }
                if (n.style.editor) {
                  n.editorIndex = 0;
                  n.text = "";
                }
              }
              group.layouts[j].push(view);
            }
          }
        } catch (e) {
          throw Error(id + " " + mode + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["darkwide", "lightwide", "darkcompact", "lightcompact"].map(capture),
  );
  writeFileSync("dist/cards.json", JSON.stringify(out));
  return out;
}
