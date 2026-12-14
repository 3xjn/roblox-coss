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
function dataSource(id, name, family = "autocomplete") {
  const path = registry + "/particles/p-" + family + "-" + id + ".tsx";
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
  family = "autocomplete",
) {
  const combo = family === "combobox";
  const role = (slot) => family + "-" + slot;
  const ids = Object.keys(inventory.examples)
    .filter((n) =>
      combo
        ? /^p-combobox-(?:[1-8]|10|11|13|15|16|17|18)$/.test(n)
        : /^p-autocomplete-\d+$/.test(n),
    )
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.data={tags:${dataSource(11, "manyTags")},movies:${dataSource(12, "top100Movies")},addresses:${dataSource(16, "sampleAddresses")},fruits:${dataSource(combo ? 11 : 13, "items", family)}};
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))};
 `,
  );
  const out = {};
  async function mode(theme, width) {
    const groups = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(4000);
    if (combo) await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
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
      const slot = (s) => page.locator("[data-slot=" + role(s) + "]"),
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
          const detached = combo && [10, 17, 18].includes(num);
          const trigger = slot("trigger");
          let base = find(root, role("input-group"));
          if (detached) {
            base = find(root, role("trigger"));
            g.normal = base;
            g.caption = base.children[0];
            g.chevron = base.children.at(-1);
            await trigger.hover();
            await settle(page);
            g.hover = await read(trigger);
            await trigger.click();
            await page.mouse.move(1, 800);
            await settle(page);
            g.opened = await read(trigger);
            const head = await read(popup.locator(":scope > div").first());
            g.header = head;
            g.search = find(head, role("input-group"));
            g.focus = find(head, "input-control");
            g.field = find(head, role("input"));
            g.addon = find(head, role("start-addon"));
            spec.combo = true;
            spec.disabled = false;
            spec.initial = (await slot("item")
              .and(page.locator("[aria-selected=true]"))
              .first()
              .count())
              ? g.caption.text
              : "";
          } else {
            g.normal = find(base, "input-control");
            g.normal.y = base.bounds[1] - root.bounds[1];
            g.label = find(root, "field-label") ?? find(root, "label");
            g.addon = find(base, role("start-addon"));
            g.toggle = find(base, role("trigger"));
            g.field = find(base, role("input"));
            spec.disabled = g.field.disabled;
            if (combo) {
              spec.combo = true;
              spec.initial = await input.inputValue();
            }
            if (spec.disabled) {
              for (const n of descendants(base))
                if (n !== base) n.style.opacity *= base.style.opacity;
              continue;
            }
            await input.click();
            await page.mouse.move(1, 800);
            await settle(page);
            g.focus = find(await read(main), "input-control");
          }
          spec.focusOpen =
            (await input.getAttribute("aria-expanded")) === "true";
          const remote = !combo && (num === 12 || num === 16);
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
          } else if (!spec.focusOpen) {
            await page.keyboard.press("ArrowDown");
            await settle(page);
          }
          const capture = () => read(popup.locator(".."));
          const surface = await capture();
          g.panel = surface;
          const body = find(surface, role("popup")),
            items = find(body, role("list"));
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
          const viewport = popup.locator("[data-slot=scroll-area-viewport]");
          if (await viewport.count()) {
            spec.fade = await viewport.evaluate((el) => {
              const style = getComputedStyle(el);
              if (style.maskImage === "none") return 0;
              const size = style.getPropertyValue("--fade-size").trim();
              if (!size.endsWith("rem"))
                throw Error("Unsupported scroll fade " + size);
              return (
                parseFloat(size) *
                parseFloat(getComputedStyle(document.documentElement).fontSize)
              );
            });
          }
          spec.pad = items.style.y;
          spec.inset = items.style.x;
          g.status = find(body, role("status"));
          if (num === 16 || (detached && num !== 18))
            spec.gutter =
              find(body, "scroll-area-viewport").style.width -
              items.style.width;
          const rows = descendants(items).filter(
            (n) => n.slot === role("item"),
          );
          if (!rows.length) throw Error("No items");
          if (detached && num !== 18) {
            const widths = await slot("item").evaluateAll((nodes) => {
              const labels = nodes.map((n) => n.lastElementChild);
              const styles = labels.map((n) => n.style.cssText);
              for (const n of labels)
                n.style.cssText = "width:max-content;flex:none";
              const result = labels.map((n) => n.getBoundingClientRect().width);
              labels.forEach((n, i) => (n.style.cssText = styles[i]));
              return result;
            });
            const label = rows[0].children.at(-1);
            const chrome =
              items.style.width - label.style.width + 2 * surface.style.border;
            surface.style.optionWidths = widths.map((w) =>
              Math.round(w + chrome),
            );
          }
          const plain = structuredClone(rows[1]);
          const previous = await input.inputValue();
          if (combo && spec.initial) {
            g.hot = await read(
              slot("item").and(page.locator("[data-highlighted]")),
            );
          } else if (!spec.auto) {
            await page.keyboard.press("ArrowDown");
            await settle(page);
            spec.inline = (await input.inputValue()) !== previous;
            g.hot = await read(slot("item").first());
          } else g.hot = structuredClone(rows[0]);
          rows[0].style.bg = plain.style.bg;
          const groupNodes = items.children.filter(
            (n) => n.slot === role("group"),
          );
          if (groupNodes.length) {
            g.separator = find(items, role("separator"));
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
          if (!combo && num === 11) {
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
          if (combo) {
            surface.x = [0, surface.bounds[0] - base.bounds[0]];
            const first = slot("item").first();
            const sample = rows[spec.initial ? 1 : 0].children.at(-1).text;
            await fill(sample);
            spec.auto = await first.evaluate((el) =>
              el.hasAttribute("data-highlighted"),
            );
            await first.click();
            await settle(page);
            const selected = await read(main);
            g.clear = find(selected, role("clear"));
            if (detached) {
              g.chosen = find(selected, role("trigger")).children[0];
              await trigger.click();
            } else await input.click();
            await settle(page);
            const selectedRow = await read(
              slot("item").and(page.locator("[aria-selected=true]")).first(),
            );
            g.indicator = selectedRow.children.find((c) => c.tag === "span");
            if (!g.indicator?.children.length)
              throw Error("Missing check indicator");
            for (const row of rows) {
              const label = row.children.at(-1);
              if (!label.text) throw Error("Missing combobox item label");
              row.choice = label.text;
            }
            if (num === 16 || num === 17) {
              const zones = await page.evaluate(() =>
                Intl.supportedValuesOf("timeZone"),
              );
              const labels = new Map(
                zones.map((z) => [z.replaceAll("_", " "), z]),
              );
              const template = rows[0];
              spec.zones = rows.map((row) => {
                const zone = labels.get(
                  row.choice.replace(/^\(GMT[^)]*\) /, ""),
                );
                if (!zone || row.style.height !== template.style.height)
                  throw Error("Unexpected timezone " + row.choice);
                return [row.choice, zone];
              });
              if (spec.zones.length !== zones.length)
                throw Error("Incomplete timezones");
              g.groups[0].rows = [template];
            } else if (num === 10) {
              spec.countries = rows.map((r) => r.choice);
              g.groups[0].rows = [rows[1]];
            }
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
          if (!combo) g.clear = find(filled, role("clear"));
          if (!detached) g.filled = find(filled, role("input"));
          if (num === (combo ? 11 : 13)) {
            const submit = page.locator("button[type=submit]");
            g.submit = find(root, "button");
            await fill("");
            if (combo) {
              await page.keyboard.press("Escape");
              await settle(page);
            }
            await submit.click();
            await settle(page);
            const invalid = await read(main);
            g.error = find(invalid, "field-error");
            g.invalidSubmit = find(invalid, "button");
            g.invalid = find(invalid, "input-control");
            await fill(data.fruits[0].label);
            if (combo) await slot("item").first().click();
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
  writeFileSync("dist/" + family + ".json", JSON.stringify(out));
  return out;
}
