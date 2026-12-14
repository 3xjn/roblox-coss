import { readTip } from "./tips.mjs";
import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

function flatten(n) {
  return [n, ...n.children.flatMap(flatten)];
}
// display:contents contributes no containing box. Fit the descendants directly
// against their nearest rendered ancestor, including nested input controls.
function boxes(n) {
  n.children = n.children.flatMap((c) =>
    c.style.display === "contents" ? boxes(c).children : [boxes(c)],
  );
  return n;
}
export async function captureFields(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const names = Object.keys(inventory.examples).filter(
    (n) => inventory.examples[n].editorPlan,
  );
  const { code, css } = await browserBundle(
    names,
    `
 import {flushSync} from 'react-dom';
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
 `,
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });

      page.setDefaultTimeout(3000);
      const main = page.locator("main"),
        root = page.locator("main > *"),
        inputs = main.locator("input,textarea");
      const resize = (w) =>
        main.evaluate((el, w) => (el.style.width = w + "px"), w);
      const read = async (w) => {
        await resize(w);
        return boxes(await root.evaluate(inspect));
      };
      for (const id of names)
        try {
          const plan = inventory.examples[id].editorPlan;
          await page.mouse.move(1, 750);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const count = await inputs.count();
          if (count !== (plan === "fieldset" ? 2 : 1))
            throw Error("Editor count " + count);
          const box = inputs.first(),
            buttons = main.locator("button");
          const limit = await box.evaluate((n) => n.maxLength);
          const initial = await box.inputValue();
          const group = (rows[id] = { views: [], count, plan });
          const tips = [];
          if (limit > 0) group.limit = limit;
          let lengths = [0];
          if (plan === "clear") {
            await buttons.click();
            await settle(page);
            if (
              (await box.inputValue()) ||
              !(await box.evaluate((n) => n === document.activeElement))
            )
              throw Error("Unexpected clear behavior");
            lengths = [initial.length, 0];
          }
          if (plan === "counter") {
            const status = main.locator("[role=status]");
            group.remaining = !(await status.count());
            if (!group.limit) throw Error("Missing maxLength");
            lengths = Array.from({ length: String(limit).length }, (_, i) =>
              group.remaining
                ? Math.max(0, limit - (10 ** (i + 1) - 1))
                : i === 0
                  ? 0
                  : 10 ** i,
            );
            if (group.remaining) lengths.reverse();
            if (lengths[0] !== 0) throw Error("Missing initial counter state");
          }
          for (const length of lengths) {
            if (plan === "clear" || plan === "counter") {
              await box.fill(
                plan === "clear" ? (length ? initial : "") : "i".repeat(length),
              );
              await box.blur();
              await settle(page);
            }
            const periods = await root.locator("svg").evaluateAll((nodes) =>
              nodes.map((n) => {
                const anim = n
                  .getAnimations()
                  .find((a) => a.effect.getTiming().iterations === Infinity);
                if (!anim) return 0;
                anim.pause();
                anim.currentTime = 0;
                return anim.effect.getTiming().duration / 1000;
              }),
            );
            for (let state = 0; state <= count; state++) {
              if (state) await inputs.nth(state - 1).focus();
              await page.mouse.move(1, 750);
              await settle(page);
              const view = await read(512),
                other = await read(256);
              geometry(view, other, [0, 0, 512, 800], [0, 0, 256, 800]);
              await resize(512);
              await attachIcons(root, view);
              let editor = 0,
                icon = 0;
              function prepare(n, opacity) {
                const s = n.style;
                s.opacity *= opacity;
                if (n.tag === "svg") {
                  const period = periods[icon++];
                  if (period) {
                    n.commandAction = "spin";
                    n.period = period;
                  }
                }
                if (n.tag === "label") n.editorIndex = editor;
                if (
                  n.slot === "input-group-addon" &&
                  !flatten(n).some((c) => c.tag === "button")
                )
                  n.editorIndex = 0;
                if (s.editor) {
                  n.editorIndex = editor++;
                  n.text = "";
                  if (plan === "counter" || plan === "clear")
                    s.editor.value = initial;
                }
                if (
                  n.text &&
                  ["field-description", "fieldset-legend"].includes(n.slot)
                )
                  s.inlineText = true;
                if (
                  plan === "counter" &&
                  n.text ===
                    (group.remaining
                      ? String(limit - length)
                      : length + "/" + limit)
                )
                  n.counter = true;
                n.children.forEach((c) => prepare(c, s.opacity));
              }
              prepare(view, 1);
              if (
                plan === "counter" &&
                flatten(view).filter((n) => n.counter).length !== 1
              )
                throw Error("Counter mismatch");
              for (const [index, n] of flatten(view)
                .filter((n) => n.tag === "button")
                .entries()) {
                const target = buttons.nth(index);
                if (plan !== "tips" && (await buttons.count()) !== 1)
                  throw Error("Unexpected buttons");
                n.fieldAction =
                  plan === "clear"
                    ? "clear"
                    : n.disabled
                      ? "disabled"
                      : "button";
                if (!n.disabled) {
                  await target.hover();
                  await settle(page);
                  n.hover = await target.evaluate(inspect);
                  if (plan === "tips" && n.slot === "tooltip-trigger") {
                    tips[index] ??= await readTip(page, id, inspect);
                    n.tip = tips[index];
                  }
                  await page.mouse.down();
                  await settle(page);
                  n.press = await target.evaluate(inspect);
                  await page.mouse.move(1, 750);
                  await page.mouse.up();
                  if (plan === "clear") {
                    if (!(await box.inputValue())) await box.fill(initial);
                    if (!state) await box.blur();
                  }
                }
              }
              group.views.push(view);
            }
          }
        } catch (e) {
          throw Error(id + " " + width + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["light", "dark"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/fields.json", JSON.stringify(result));
  return result;
}
