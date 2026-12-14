import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

function descendants(n) {
  return [n, ...n.children.flatMap(descendants)];
}
function find(n, slot) {
  return descendants(n).find((c) => c.slot === slot);
}
// Evaluate the pinned examples' private data literals in the same browser
// bundle. Some rows are inaccessible through an empty query or a limited list.
function dataSource(id, name) {
  const path = registry + "/particles/p-autocomplete-" + id + ".tsx";
  const ast = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  return ast.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => s.declarationList.declarations)
    .find((d) => d.name.getText() === name)
    .initializer.getText();
}
export async function captureAutocomplete(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples)
    .filter((n) => /^p-autocomplete-\d+$/.test(n))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.data={tags:${dataSource(11, "manyTags")},movies:${dataSource(12, "top100Movies")},addresses:${dataSource(16, "sampleAddresses")},fruits:${dataSource(13, "items")}};
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))};
 `,
  );
  const out = {};
  async function mode(theme, width) {
    const groups = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(4000);
    await page.route("**/*", (r) => r.abort());
    try {
      await page.setContent(
        documentHTML(
          theme,
          faces,
          css + "main{width:256px;margin:32px auto 0}",
        ),
      );
      await page.addScriptTag({ content: code });
      const data = await page.evaluate(() => {
        Math.random = () => 0.5;
        return window.data;
      });
      const slot = (s) => page.locator("[data-slot=autocomplete-" + s + "]"),
        input = slot("input"),
        popup = slot("popup"),
        main = page.locator("main");
      async function read(el) {
        const n = await el.evaluate(inspect);
        geometry(n, n, n.bounds, n.bounds);
        for (const c of descendants(n)) {
          c.text = c.text.replaceAll("\u2060", "");
          if (
            c.text &&
            ["start", "left"].includes(c.style.textAlign) &&
            c.style.justify !== "center"
          )
            c.style.inlineText = true;
        }
        if (descendants(n).some((x) => x.tag === "svg"))
          await attachIcons(el, n, "svg:visible");
        return n;
      }
      async function fill(q) {
        await input.fill(q);
        await settle(page);
      }
      async function done() {
        await page.waitForFunction(
          () => !document.querySelector("[aria-busy=true]"),
        );
        await settle(page);
      }
      for (const id of ids)
        try {
          const num = Number(id.split("-").at(-1));
          const g = (groups[id] = { spec: {}, groups: [] }),
            spec = g.spec;
          await page.mouse.move(1, 800);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const root = await read(main);
          const base = find(root, "autocomplete-input-group");
          g.normal = find(base, "input-control");
          g.normal.y = base.bounds[1] - root.bounds[1];
          g.label = find(root, "field-label") ?? find(root, "label");
          g.addon = find(base, "autocomplete-start-addon");
          g.toggle = find(base, "autocomplete-trigger");
          g.field = find(base, "autocomplete-input");
          spec.disabled = g.field.disabled;
          if (spec.disabled) {
            for (const n of descendants(base))
              if (n !== base) n.style.opacity *= base.style.opacity;
            continue;
          }
          await input.click();
          await page.mouse.move(1, 800);
          await settle(page);
          g.focus = find(await read(main), "input-control");
          spec.focusOpen =
            (await input.getAttribute("aria-expanded")) === "true";
          const remote = num === 12 || num === 16;
          const list = slot("list");
          if (remote) {
            spec.kind = num === 12 ? "movie" : "address";
            await fill(num === 12 ? "19" : "a");
            const spinner = slot("status").locator("svg");
            spec.period = await spinner.evaluate((n) => {
              const a = n.getAnimations()[0];
              a.pause();
              a.currentTime = 0;
              return a.effect.getTiming().duration / 1000;
            });
            g.loading = await read(slot("status"));
            await done();
          } else {
            await page.keyboard.press("ArrowDown");
            await settle(page);
          }
          const capture = () => read(popup.locator(".."));
          const surface = await capture();
          g.panel = surface;
          const body = find(surface, "autocomplete-popup"),
            items = find(body, "autocomplete-list");
          spec.auto = await slot("item")
            .first()
            .evaluate((el) => el.hasAttribute("data-highlighted"));
          spec.gap = Math.round(
            surface.bounds[1] - base.bounds[1] - base.bounds[3],
          );
          const cap = await popup.evaluate(
            (n) => getComputedStyle(n).maxHeight,
          );
          spec.cap = Number(cap.match(/([\d.]+)px\)?$/)[1]);
          spec.pad = items.style.y;
          spec.inset = items.style.x;
          g.status = find(body, "autocomplete-status");
          if (num === 16)
            spec.gutter =
              find(body, "scroll-area-viewport").style.width -
              items.style.width;
          const rows = descendants(items).filter(
            (n) => n.slot === "autocomplete-item",
          );
          if (!rows.length) throw Error("No items");
          const plain = structuredClone(rows[1]);
          const previous = await input.inputValue();
          if (!spec.auto) {
            await page.keyboard.press("ArrowDown");
            await settle(page);
            spec.inline = (await input.inputValue()) !== previous;
            g.hot = await read(slot("item").first());
          } else g.hot = structuredClone(rows[0]);
          rows[0].style.bg = plain.style.bg;
          const groupNodes = items.children.filter(
            (n) => n.slot === "autocomplete-group",
          );
          if (groupNodes.length) {
            g.separator = find(items, "autocomplete-separator");
            spec.space =
              (groupNodes[1].y -
                groupNodes[0].y -
                groupNodes[0].style.height -
                g.separator.style.height) /
              2;
            spec.gutter =
              find(body, "scroll-area-viewport").style.width -
              items.style.width;
            for (const group of groupNodes) {
              const [heading, ...options] = group.children;
              g.groups.push({ heading, rows: options });
            }
          } else g.groups.push({ rows });
          if (num === 11) {
            spec.limit = rows.length;
            g.groups[0].rows = data.tags.map(({ value }) => ({
              ...plain,
              text: value,
            }));
            g.status.text = g.status.text.replace(/\d+/, "{count}");
          }
          if (remote) {
            const candidates = [...rows];
            if (num === 12) {
              await fill("20");
              await done();
              const remaining = await read(list);
              candidates.push(...remaining.children);
            }
            const entries = num === 12 ? data.movies : data.addresses;
            g.groups[0].rows = entries.map((entry) => {
              const row = candidates.find((n) =>
                descendants(n).some(
                  (t) => t.text === (entry.title ?? entry.mainText),
                ),
              );
              if (!row) throw Error("Missing " + JSON.stringify(entry));
              row.value = entry.title ?? entry.text;
              row.terms = entry.title
                ? [entry.title, String(entry.year)]
                : [entry.text];
              row.style.bg = plain.style.bg;
              return row;
            });
            await fill(num === 12 ? "Pulp" : "Baker");
            await done();
            spec.single = (await slot("status").innerText()).replace(
              "1",
              "{count}",
            );
            g.status.text = g.status.text.replace(/\d+/, "{count}");
            if (num === 12) {
              await fill("will_error");
              await done();
              g.failure = await read(slot("status"));
            }
            const src = readFileSync(
              registry + "/particles/" + id + ".tsx",
              "utf8",
            );
            const timing = src.match(/Math.random\(\) \* (\d+) \+ (\d+)/);
            spec.wait = [
              Number(src.match(/}, (\d+)\);/)[1]),
              Number(timing[1]),
              Number(timing[2]),
            ];
            if (num === 12)
              spec.failureRate = Number(
                src.match(/Math.random\(\) < ([\d.]+)/)[1],
              );
          }
          surface.children = [];
          await fill("zzexample");
          if (remote) await done();
          g.empty = await read(slot(remote ? "status" : "empty"));
          if (remote) {
            const leaf = descendants(g.empty).find((n) =>
              n.text.includes("zzexample"),
            );
            leaf.text = leaf.text.replace("zzexample", "{query}");
          }
          const filled = await read(main);
          g.clear = find(filled, "autocomplete-clear");
          g.filled = find(filled, "autocomplete-input");
          if (num === 13) {
            const submit = page.locator("button[type=submit]");
            g.submit = find(root, "button");
            await fill("");
            await submit.click();
            await settle(page);
            const invalid = await read(main);
            g.error = find(invalid, "field-error");
            g.invalidSubmit = find(invalid, "button");
            g.invalid = find(invalid, "input-control");
            await fill(data.fruits[0].label);
            await page.keyboard.press("Escape");
            await settle(page);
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
            await submit.click();
            await settle(page);
            spec.period = await submit.locator("svg").evaluate((n) => {
              const a = n.getAnimations()[0];
              a.pause();
              a.currentTime = 0;
              return a.effect.getTiming().duration / 1000;
            });
            g.busy = find(await read(main), "button");
            spec.delay = await page.evaluate(() => {
              window.restore();
              window.finish();
              return window.delay / 1000;
            });
            await settle(page);
            spec.message = (await page.evaluate(() => window.message)).replace(
              data.fruits[0].value,
              "{value}",
            );
            spec.values = data.fruits.map((f) => f.value);
          }
          await page.keyboard.press("Escape");
          await settle(page);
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
  writeFileSync("dist/autocomplete.json", JSON.stringify(out));
  return out;
}
