import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { paintCardFrame } from "./tables.mjs";
import { intervals, prepare } from "./content.mjs";
import { captureSelects } from "./selects.mjs";
import { geometry, settle } from "./tabs.mjs";

// Fit relative option geometry using the two actual CSS trigger and popup widths.
export function fitSelect(s, t) {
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
  const ids = Object.keys(inventory.examples).filter((id) =>
    id.startsWith("p-card-"),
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
          const input = root.locator("input[data-slot=input]");
          const types = await input.evaluateAll((ns) => ns.map((n) => n.type));
          const count = types.length;
          const login = types.join(",") === "email,password";
          const action = root.locator("button:not([data-slot=select-trigger])");
          if (
            (!login && count !== Number(forms.includes(id))) ||
            (await action.count()) !== 1
          )
            throw Error("Unexpected card controls");
          const labels = await root.locator("label").evaluateAll((ns) =>
            ns.map((n) => {
              const control = n.control;
              if (control?.dataset.slot === "select-trigger")
                return "select-trigger";
              return [
                ...n
                  .closest("[data-slot=card]")
                  .querySelectorAll("input[data-slot=input]"),
              ].indexOf(control);
            }),
          );
          const group = (groups[id] = {
            layouts: [],
            login,
            select: selects[mode][id],
          });
          if (group.select) fitSelect(group.select, large[mode][id]);
          const ranges = await root.evaluate(intervals);
          await read(320);
          const link = root.locator("a");
          let anchor;
          if (await link.count()) {
            await link.hover();
            await settle(page);
            anchor = await link.evaluate((n) => ({
              href: n.getAttribute("href"),
              underline: getComputedStyle(n).textDecorationLine === "underline",
            }));
          }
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
          const states = count + 1;
          for (let state = 0; state < states * (login ? 2 : 1); state++) {
            if (state === states) {
              const email = input.first();
              await email.fill("bad");
              await action.click();
              await settle(page);
              if (
                !(await email.evaluate(
                  (n) =>
                    document.activeElement === n &&
                    n.getAttribute("aria-invalid") === "true",
                ))
              )
                throw Error("Expected invalid submission to focus the email");
              await email.blur();
              await page.mouse.move(0, 750);
              await settle(page);
            }
            if (state % states) {
              await input.nth((state % states) - 1).focus();
              await settle(page);
            }
            for (const [j, [a, b]] of ranges.entries()) {
              const view = await read(b);
              await paintCardFrame(root, view);
              await attachIcons(root, view);
              const other = await read(a);
              geometry(view, other, [0, 0, b, 800], [0, 0, a, 800]);
              view.style.minContainer = a;
              let index = 0,
                editor = 0;
              for (const n of flat(view)) {
                if (n.style.sides.some((v) => v !== n.style.sides[0]))
                  n.partial = true;
                if (n.tag === "label") {
                  const control = labels[index++];
                  if (typeof control === "number" && control >= 0)
                    n.editorIndex = control;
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
                  n.fieldAction = login ? "submit" : "button";
                  n.hover = hover;
                  n.press = press;
                }
                if (n.tag === "a") n.inlineLink = anchor;
                if (n.style.editor) {
                  n.editorIndex = editor;
                  if (login) n.style.editor.value = "";
                  if (types[editor++] === "password") {
                    n.style.editor.masked = true;
                    n.unsupported.push(
                      "visual password mask only / native selection, cursor and clipboard differ",
                    );
                  }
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
