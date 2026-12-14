import { wrapsField } from "./registry.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

function all(n) {
  return [n, ...n.children.flatMap(all)];
}
function align(n) {
  if (
    n.text &&
    n.slot !== "avatar-fallback" &&
    n.style.justify !== "center" &&
    ["start", "left"].includes(n.style.textAlign)
  )
    n.style.inlineText = true;
  if (n.tag === "label") n.passive = true;
  n.children.forEach(align);
}
export async function captureSelects(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
  embedded,
  previewProps = {},
  containerWidth = previewProps.totalResults ? 512 : 256,
) {
  const ids =
    embedded ??
    Object.keys(inventory.examples)
      .filter(
        (n) => wrapsField(inventory, n, "select") || /^p-select-\d+$/.test(n),
      )
      .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const source = readFileSync(registry + "/particles/p-select-7.tsx", "utf8");
  const multi = source.slice(
    source.indexOf("const languages"),
    source.indexOf("export default"),
  );
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 ${multi}
 window.summaries=[renderValue([]),...values.flatMap(first=>values.map((_,i)=>renderValue([first,...values.filter(v=>v!==first).slice(0,i)])))];
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id} {...${JSON.stringify(previewProps)}}/>))};
 `,
  );
  const out = {};
  async function mode(theme, width) {
    const groups = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    await page.route("**/*", (r) => r.abort());
    await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
    try {
      await page.setContent(
        documentHTML(
          theme,
          faces,
          css + `main{width:${containerWidth}px;margin:330px auto 0}`,
        ),
      );
      await page.addScriptTag({ content: code });
      const main = page.locator("main"),
        slot = (s) => page.locator("[data-slot=" + s + "]"),
        button = slot("select-trigger"),
        list = slot("select-list");
      const open = async () => {
        await button.evaluate((el) => el.click());
        await settle(page);
      };
      const read = async (el) => {
        const n = await el.evaluate(inspect);
        await attachIcons(el, n);
        align(n);
        return n;
      };
      async function closed() {
        const n = await read(main);
        geometry(n, n, n.bounds, n.bounds);
        return n;
      }
      const trigger = (n) => all(n).find((t) => t.slot === "select-trigger");
      for (const id of ids)
        try {
          await page.mouse.move(1, 900);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const root = await closed();
          const base = trigger(root);
          const g = (groups[id] = {
            base,
            values: [],
            initial: [],
            decor: [],
            rows: [],
          });
          for (const n of all(root)) {
            if (
              ["select-label", "field-description", "field-label"].includes(
                n.slot,
              )
            )
              g.decor.push(n);
          }
          if (base.disabled) {
            for (const n of all(base).slice(1))
              n.style.opacity *= base.style.opacity;
            continue;
          }
          const form = id === "p-select-11",
            many = id === "p-select-7",
            zones = id === "p-select-13";
          if (form) {
            const submit = page.locator("button[type=submit]");
            g.submit = all(root).find((n) => n.slot === "button");
            await submit.hover();
            await settle(page);
            g.submitHot = await submit.evaluate(inspect);
            await submit.click();
            await settle(page);
            const invalid = await closed();
            g.invalid = trigger(invalid);
            g.error = all(invalid).find((n) => n.slot === "field-error");
            g.invalidSubmit = all(invalid).find((n) => n.slot === "button");
            await page.mouse.move(1, 900);
          }
          await open();
          const panel = list.locator("..");
          const box = await read(panel);
          geometry(box, box, box.bounds, box.bounds);
          const [x, y] = box.bounds;
          const side =
            await slot("select-positioner").getAttribute("data-side");
          const meta = await list.evaluate((el) => ({
            scroll: el.scrollTop,
            height: el.scrollHeight,
            rows: [...el.querySelectorAll("[role=option]")].map((n) => ({
              checked: n.getAttribute("aria-selected") === "true",
              label: n.textContent.trim(),
              hot: n.hasAttribute("data-highlighted"),
            })),
          }));
          const rows = all(box).filter((n) => n.slot === "select-item");
          const hot = meta.rows.findIndex((n) => n.hot);
          if (hot < 0) throw Error("no highlighted option");
          g.initial = meta.rows.flatMap((n, i) => (n.checked ? [i] : []));
          g.hot = structuredClone(rows[hot]);
          const cold = rows.find((n, i) => i !== hot && !n.disabled);
          rows[hot].style.bg = cold.style.bg;
          const body = box.children[0];
          for (const n of all(body)) {
            if (
              ![
                "select-item",
                "select-group-label",
                "select-separator",
              ].includes(n.slot)
            )
              continue;
            n.x = [0, n.bounds[0] - body.bounds[0]];
            n.y = n.bounds[1] - body.bounds[1] + meta.scroll;
            if (n.slot === "select-item") {
              const i = g.rows.length;
              if (meta.rows[i].checked) g.mark = n.children.shift();
              if (n.disabled)
                for (const child of all(n).slice(1))
                  child.style.opacity *= n.style.opacity;
              n.label = meta.rows[i].label;
              g.rows.push(n);
            } else g.decorations = (g.decorations ?? []).concat(n);
          }
          g.align = side === "none";
          g.dx = x - base.bounds[0];
          g.dy = g.align
            ? y - base.bounds[1] + rows[hot].y - meta.scroll
            : y - base.bounds[1] - base.bounds[3];
          box.style.height = meta.height + box.style.border * 2;
          box.children = [];
          box.x = [0, g.dx];
          box.y = g.dy;
          g.panel = box;
          if (many) {
            g.summaries = await page.evaluate(() => window.summaries);
          } else if (zones) {
            if (
              !g.rows.every(
                (n) =>
                  n.style.height === rows[0].style.height &&
                  n.children[0].text === n.label,
              )
            )
              throw Error("timezone template mismatch");
            for (const direction of ["up", "down"]) {
              const arrow = await read(
                slot("select-scroll-" + direction + "-arrow"),
              );
              geometry(arrow, arrow, arrow.bounds, arrow.bounds);
              const glyph = arrow.children[0];
              glyph.x = [0.5, glyph.x[1] - arrow.bounds[2] / 2];
              g[direction] = arrow;
            }
            g.zones = g.rows.map((n) => n.label);
            g.rows = g.rows.slice(0, 1);
          } else {
            for (const [i, row] of rows.entries()) {
              if (row.disabled) continue;
              if (!(await list.isVisible())) await open();
              if (!g.mark && i > 0) {
                const check = await read(slot("select-item").first());
                geometry(check, check, check.bounds, check.bounds);
                g.mark = check.children[0];
              }
              await list.evaluate(
                (n, i) => n.querySelectorAll("[role=option]")[i].click(),
                i,
              );
              await settle(page);
              await list.waitFor({ state: "hidden", timeout: 1500 });
              const view = await closed();
              const selected = trigger(view);
              if (!selected || (await list.isVisible()))
                throw Error("selection did not close " + i);
              g.values[i] = selected;
              if (form) {
                const submit = page.locator("button[type=submit]");
                await page.evaluate(() => {
                  const timer = window.setTimeout;
                  window.setTimeout = (fn, ms, ...args) => {
                    if (ms >= 500) {
                      window.delay = ms;
                      window.finish = () => fn(...args);
                      return -1;
                    }
                    return timer(fn, ms, ...args);
                  };
                  window.restore = () => (window.setTimeout = timer);
                  window.alert = (s) => (window.message = s);
                });
                await submit.evaluate((n) => n.click());
                await settle(page);
                if (!g.busy) {
                  g.period = await submit.locator("svg").evaluate((n) => {
                    const a = n.getAnimations()[0];
                    a.pause();
                    a.currentTime = 0;
                    return a.effect.getTiming().duration / 1000;
                  });
                  g.busy = all(await closed()).find((n) => n.slot === "button");
                }
                g.delay = await page.evaluate(() => {
                  window.restore();
                  window.finish();
                  return window.delay / 1000;
                });
                await settle(page);
                (g.messages ??= []).push(
                  await page.evaluate(() => window.message),
                );
              }
            }
          }
          if (zones) {
            const value = base.children.find((n) => n.slot === "select-value");
            value.children[0].w = [1, 0];
          }
          if (!g.mark?.children[0]?.runs) throw Error("no check icon");
          if (await list.isVisible()) {
            await page.keyboard.press("Escape");
            await settle(page);
          }
        } catch (e) {
          throw Error(id + " " + width + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  if (!embedded) writeFileSync("dist/selects.json", JSON.stringify(out));
  return out;
}
