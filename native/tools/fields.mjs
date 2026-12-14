import { captureCopy } from "./copy.mjs";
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
        inputs = main.locator("input,textarea,[data-slot=composer-input]");
      const resize = (w) =>
        main.evaluate((el, w) => {
          el.style.width = w + "px";
          // Focus and hover can scroll a wide measurement fixture on compact
          // viewports. All geometry is relative to the unscrolled parent.
          window.scrollTo(0, 0);
        }, w);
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
          const initial = plan === "composer" ? "" : await box.inputValue();
          const group = (rows[id] = { views: [], count, plan });
          const tips = [];
          if (limit > 0) group.limit = limit;
          let lengths = [0];
          if (plan === "composer") {
            lengths = [0, 1, 2];
            group.maxWidth = (await read(720)).bounds[2];
            const send = main.locator("[data-slot=composer-submit]");
            if (!(await send.isDisabled()))
              throw Error("Unexpected empty submit");
          }
          if (plan === "copy") {
            lengths = [0, 1];
            await box.fill("edited URL");
            const probe = await captureCopy(buttons);
            if (probe.value !== "edited URL")
              throw Error("Copy did not read the live text");
            group.delay = probe.delay;
            await page.evaluate(() => window.resetCopy());
            await box.fill(initial);
            await box.blur();
            await settle(page);
          }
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
          if (id.startsWith("p-group-"))
            group.maxWidth = (await read(512)).bounds[2];
          const large = group.maxWidth ?? 512,
            small = plan === "composer" ? 320 : group.maxWidth ? 180 : 256;
          if (plan === "search" || plan === "email") lengths = [0, 1];
          const toggles = main.locator("button[aria-pressed]");
          if (plan === "format") {
            if ((await toggles.count()) !== 2)
              throw Error("Unknown formatting controls");
            lengths = [0, 1, 2, 3];
          }
          for (const length of lengths) {
            if (plan === "composer" && length) {
              await box.fill(length === 1 ? "hi" : "hi\nthere");
              await box.blur();
              await settle(page);
              if (
                await main.locator("[data-slot=composer-submit]").isDisabled()
              )
                throw Error("Expected enabled submit");
            }
            if (plan === "copy" && length) {
              const result = await captureCopy(buttons);
              if (result.value !== initial || result.delay !== group.delay)
                throw Error("Inconsistent copy behavior");
              await settle(page);
            }
            if (plan === "format") {
              for (let k = 0; k < 2; k++) {
                const toggle = toggles.nth(k);
                const pressed = String(Boolean(length & (1 << k)));
                if ((await toggle.getAttribute("aria-pressed")) !== pressed)
                  await toggle.evaluate((n) => n.click());
                await settle(page);
                if ((await toggle.getAttribute("aria-pressed")) !== pressed)
                  throw Error("Format state mismatch");
              }
              await box.blur();
            }
            if (plan === "email" && length) {
              await box.fill("invalid");
              await box.press("Enter");
              await main.locator("[data-slot=field-error]").waitFor();
              await box.blur();
              await settle(page);
            }
            if (plan === "search" && length) {
              await page.evaluate(() => {
                const timer = window.setTimeout;
                window.setTimeout = (fn, ms, ...args) => {
                  if (ms > 0) {
                    window.delay = ms;
                    window.setTimeout = timer;
                    window.finish = () => fn(...args);
                    return -1;
                  }
                  return timer(fn, ms, ...args);
                };
              });
              await box.fill("probe");
              await main.locator("svg[role=status]").waitFor();
              group.delay = await page.evaluate(() => window.delay / 1000);
              await box.blur();
              await settle(page);
            }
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
              const measure = async (w) => {
                if (plan === "composer") {
                  await resize(w);
                  await settle(page);
                }
                return read(w);
              };
              const view = await measure(large),
                other = await measure(small);
              if (plan === "composer") {
                for (const tree of [view, other]) {
                  // The editor owns its draft. Discard browser-generated text
                  // nodes, transient scrollbar thumbs and the live announcer.
                  const area = flatten(tree).find(
                    (n) => n.slot === "composer-scroll-area",
                  );
                  area.children = area.children.filter(
                    (n) => n.slot === "scroll-area-viewport",
                  );
                  const editor = flatten(tree).find(
                    (n) => n.slot === "composer-input",
                  );
                  editor.text = "";
                  editor.style.editor.value = "";
                  editor.children = [];
                  tree.children = tree.children.filter((n) => n.tag !== "span");
                  const notice = tree.children.find((n) => n.tag === "p");
                  notice.counter = true;
                }
              }
              geometry(view, other, [0, 0, large, 800], [0, 0, small, 800]);
              await resize(large);
              await attachIcons(root, view);
              let editor = 0,
                icon = 0;
              function prepare(n, opacity) {
                const s = n.style;
                s.opacity *= opacity;
                if (s.sides.some((side) => side !== s.sides[0]))
                  n.partial = true;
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
                  if (["search", "email", "counter", "clear"].includes(plan))
                    s.editor.value = initial;
                }
                if (
                  n.text &&
                  [
                    "field-description",
                    "fieldset-legend",
                    "field-error",
                  ].includes(n.slot)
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
                if (
                  !["tips", "format", "composer"].includes(plan) &&
                  (await buttons.count()) !== 1
                )
                  throw Error("Unexpected buttons");
                n.fieldAction =
                  plan === "clear"
                    ? "clear"
                    : n.disabled
                      ? "disabled"
                      : "button";
                if (plan === "composer" && !n.disabled)
                  n.fieldAction =
                    n.slot === "composer-submit" ? "send" : "attach";
                if (plan === "copy") n.fieldAction = "copy";
                if (plan === "format" && n.slot === "toggle")
                  n.fieldAction = "toggle" + index;
                if (!n.disabled) {
                  await target.hover();
                  await settle(page);
                  n.hover = await target.evaluate(inspect);
                  if (n.slot === "tooltip-trigger") {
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
            if (plan === "search" && length) {
              await page.evaluate(() => window.finish());
              await main
                .locator("svg[role=status]")
                .waitFor({ state: "hidden" });
            }
          }
          if (plan === "composer") {
            const status = main.locator("p[role=status]");
            if ((await buttons.count()) === 2) {
              await buttons.first().click();
              group.attachment = await status.textContent();
              if (!group.attachment) throw Error("Missing attachment notice");
            }
            await box.fill("abc");
            await box.press("Enter");
            await settle(page);
            const sent = await status.textContent();
            if (!sent.endsWith("abc") || !(await buttons.last().isDisabled()))
              throw Error("Unexpected composer submission: " + sent);
            group.prefix = sent.slice(0, -3);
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
