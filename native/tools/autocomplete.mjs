import { embedAvatar } from "./avatars.mjs";
import { wrappedRows } from "./virtual-rows.mjs";
import { wrapsField } from "./registry.mjs";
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
    .filter(
      (n) =>
        (combo && n === "p-group-23") ||
        wrapsField(inventory, n, family) ||
        (combo ? /^p-combobox-\d+$/.test(n) : /^p-autocomplete-\d+$/.test(n)),
    )
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.data={tags:${dataSource(11, "manyTags")},movies:${dataSource(12, "top100Movies")},addresses:${dataSource(16, "sampleAddresses")},fruits:${dataSource(combo ? 11 : 13, "items", family)}};
 window.members=${ids.includes("p-group-23") ? dataSource(23, "members", "group") : "[]"};
 window.multiFruits=${combo ? dataSource(12, "items", family) : "[]"};
 window.show=(id,key=id)=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={key}/>))};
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
      let input;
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
          const num = id.startsWith(`p-${family}-`)
            ? Number(id.split("-").at(-1))
            : undefined;
          const g = (groups[id] = { spec: {}, groups: [] }),
            spec = g.spec;
          await page.mouse.move(1, 800);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const chips = combo && (await slot("chips").count()) > 0;
          const team = combo && (await main.locator("ul").count()) > 0;
          const multiple = chips || team;
          input = slot(chips ? "chips-input" : "input");
          const remove = chips
            ? slot("chip-remove")
            : main.locator("li button");
          if (multiple) {
            spec.multiple = chips ? "chips" : "team";
            spec.defaults = await (
              chips ? slot("chip") : main.locator("li>span:nth-child(2)")
            ).allTextContents();
            while (await remove.count())
              await remove.last().evaluate((n) => n.click());
            await page.mouse.click(1, 800);
            await settle(page);
          }
          const root = await read(main);
          g.description = find(root, "field-description");
          const filter = id === "p-group-23";
          const detached = filter || (combo && [10, 17, 18].includes(num));
          const trigger = slot("trigger");
          let base = find(root, role("input-group"));
          if (chips) {
            base = find(root, role("chips"));
            g.normal = base;
            g.label = find(root, "field-label");
            g.field = find(base, role("chips-input"));
            g.addon = find(base, role("start-addon"));
            spec.disabled = false;
            spec.combo = true;
            await input.click();
            await page.mouse.move(1, 800);
            await settle(page);
            g.focus = find(await read(main), role("chips"));
            spec.minEditor = await input.evaluate((n) =>
              parseFloat(getComputedStyle(n).minWidth),
            );
            spec.gapX = base.style.gap;
            spec.gapY = base.style.rowGap;
            spec.padding = base.style.x + base.style.border;
          } else if (detached) {
            base = find(root, role("trigger"));
            g.normal = base;
            if (filter) {
              base.partial = true;
              const clear = main.locator("[aria-label='Remove filter']");
              await clear.hover();
              await settle(page);
              g.clearHover = await read(clear);
            } else {
              g.caption = base.children[0];
              g.chevron = base.children.at(-1);
            }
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
            if (filter) {
              spec.multiple = "filter";
              g.opened.partial = true;
            } else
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
          if (detached && num !== 18 && !filter) {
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
          // Preserve actual browser line breaks for variable-height virtual rows.
          // Store only exceptions. Option values stay intact for filtering and selection.
          if (combo && [10, 16, 17].includes(num)) {
            const base = rows[num === 10 ? 1 : 0].style.height;
            const wrapped = await slot("item").evaluateAll(wrappedRows, base);
            if (wrapped.length) surface.style.wrappedRows = wrapped;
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
          if (filter) {
            await captureFilter({
              g,
              base,
              page,
              slot,
              read,
              main,
              rows,
              fill,
              input,
            });
          } else if (multiple) {
            surface.x = [0, surface.bounds[0] - base.bounds[0]];
            for (const row of rows) row.choice = row.children.at(-1).text;
            await fill(rows[0].choice);
            const first = slot("item").first();
            spec.auto = await first.evaluate((el) =>
              el.hasAttribute("data-highlighted"),
            );
            await first.click();
            await settle(page);
            spec.filteredOpen = await popup.isVisible();
            if (!spec.filteredOpen) await input.click();
            await settle(page);
            const selected = await read(
              slot("item").and(page.locator("[aria-selected=true]")).first(),
            );
            g.indicator = selected.children.find((c) => c.tag === "span");
            for (let i = 1; i < rows.length; i++) {
              await slot("item").nth(i).click();
              await settle(page);
              if (i === 1) spec.keepOpen = await popup.isVisible();
              if (!(await popup.isVisible())) await input.click();
            }
            await page.keyboard.press("Escape");
            await page.mouse.move(1, 800);
            await settle(page);
            const full = await read(main);
            const container = find(full, chips ? role("chips") : "ul");
            g.pieces = container.children.filter(
              (c) => c.slot === (chips ? role("chip") : "li"),
            );
            if (g.pieces.length !== rows.length)
              throw Error("Multi selection lost items " + g.pieces.length);
            for (const [i, piece] of g.pieces.entries()) {
              if (piece.children[chips ? 0 : 1].text !== rows[i].choice)
                throw Error("Selection order mismatch");
            }
            await remove.first().hover();
            await settle(page);
            g.removeHover = await read(remove.first());
            await page.mouse.move(1, 800);
            if (chips) {
              g.filled = find(container, role("chips-input"));
              g.filledAddon = find(container, role("start-addon"));
              g.normal.style.optionWidths = g.pieces.map((n) => n.bounds[2]);
              g.normal.style.wrapHeight = container.style.height;
            } else {
              // Chromium determines which glyphs survive CSS text-overflow.
              // Keep the full label for filtering and the clipped run for paint.
              const runs = await main
                .locator("li>span:nth-child(2)")
                .evaluateAll((nodes) =>
                  nodes.map((n) => {
                    const text = n.textContent;
                    if (
                      getComputedStyle(n).textOverflow !== "ellipsis" ||
                      n.scrollWidth <= n.clientWidth
                    )
                      return text;
                    const limit = n.getBoundingClientRect().width;
                    const probe = n.cloneNode(false);
                    probe.style.cssText =
                      "position:fixed;width:max-content;max-width:none;visibility:hidden";
                    n.after(probe);
                    let run = "";
                    for (const letter of text) {
                      probe.textContent = run + letter + "…";
                      if (probe.getBoundingClientRect().width > limit) break;
                      run += letter;
                    }
                    probe.remove();
                    return run + "…";
                  }),
                );
              for (const [i, piece] of g.pieces.entries())
                piece.children[1].displayText = runs[i];
              g.team = container;
              spec.gapY =
                g.pieces[1].y - g.pieces[0].y - g.pieces[0].style.height;
              spec.divider =
                g.pieces[0].style.sides[2] - g.pieces.at(-1).style.sides[2];
            }
            await input.click();
          } else if (combo) {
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
                if (!zone) throw Error("Unexpected timezone " + row.choice);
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
          if (!detached && !multiple) g.filled = find(filled, role("input"));
          if ((combo && num === 12) || num === (combo ? 11 : 13)) {
            const fruits = multiple
              ? await page.evaluate(() => window.multiFruits)
              : data.fruits;
            if (multiple) {
              await page.keyboard.press("Escape");
              while (await remove.count())
                await remove.last().evaluate((n) => n.click());
              await settle(page);
            }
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
            g.invalid = find(invalid, chips ? role("chips") : "input-control");
            // Independent snapshots must not inherit deferred validation or
            // focus restoration from the intentionally invalid submission.
            await page.evaluate((id) => window.show(id, id + "-valid"), id);
            await settle(page);
            await fill(fruits[0].label);
            if (combo) {
              await slot("item")
                .filter({ hasText: fruits[0].label })
                .first()
                .click();
              // Wait for Base UI to commit the selection before Escape can
              // dismiss the list and restore the previous form value.
              await page.waitForFunction(({ label, value }) => {
                const data = new FormData(document.querySelector("main form"));
                return [...data.values()].some(
                  (item) => item === value || item === label,
                );
              }, fruits[0]);
            }
            // Escape can clear a closed single-select after the click.
            // Move focus to the real submit button before validating the form.
            if (combo) await submit.focus();
            else await page.keyboard.press("Escape");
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
            // Use the real submit handler, including form validation.
            await submit.evaluate((button) =>
              button.form.requestSubmit(button),
            );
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
              fruits[0].value,
              "{value}",
            );
            spec.values = fruits.map((f) => f.value);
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

// The trigger shows the first selected member and a tabular +N badge.
// Probe every first-member/count pair through the real controlled picker.
async function captureFilter({
  g,
  base,
  page,
  slot,
  read,
  main,
  rows,
  fill,
  input,
}) {
  const choices = slot("item"),
    spec = g.spec;
  const members = await page.evaluate(() => window.members);
  spec.defaults = [];
  if (members.length !== rows.length) throw Error("Member count mismatch");
  const selected = await choices.evaluateAll((ns) =>
    ns.map((n) => n.getAttribute("aria-selected") === "true"),
  );
  for (const [i, row] of rows.entries()) {
    const label = members[i].label;
    const content = row.children.at(-1);
    if (!descendants(content).some((n) => n.text === label))
      throw Error("Member label changed");
    row.choice = label;
    const avatar = find(content, "avatar-fallback");
    await embedAvatar(page, avatar, {
      url: members[i].avatar,
      size: avatar.bounds[2],
    });
    if (selected[i]) {
      g.indicator = row.children[0];
      spec.defaults.push(label);
    }
    row.children = [content];
  }
  if (!g.indicator) throw Error("Missing selected member");
  const group = main.locator("[data-slot=group]");
  const toggle = async (i) => {
    await choices.nth(i).evaluate((n) => n.click());
    await settle(page);
  };
  const capture = async (index) => {
    const n = await read(group);
    n.children = n.children.filter((c) =>
      ["group-text", "separator", "combobox-trigger", "button"].includes(
        c.slot,
      ),
    );
    if (n.children.length !== 5) throw Error("Unexpected filter group");
    for (const child of n.children)
      if (child.style.sides.some((s) => s !== child.style.sides[0]))
        child.partial = true;
    const trigger = n.children[2];
    trigger.style.bg = base.style.bg;
    if (index !== undefined) {
      const avatar = find(trigger, "avatar-fallback");
      avatar.photo = find(rows[index], "avatar-fallback").photo;
      if (!descendants(trigger).some((c) => c.text === members[index].label))
        throw Error("Member order changed");
    }
    return n;
  };
  for (const [i, on] of selected.entries()) if (on) await toggle(i);
  spec.keepOpen = await slot("popup").isVisible();
  g.filters = [await capture()];
  for (const [index, member] of members.entries()) {
    await fill(member.label);
    if ((await choices.count()) !== 1)
      throw Error("Search did not match one member");
    await toggle(0);
    spec.filteredOpen = await slot("popup").isVisible();
    if (!spec.filteredOpen || (await input.inputValue()) !== "")
      throw Error("Unexpected member search reset");
    g.filters.push(await capture(index));
    for (let j = 1; j < members.length; j++) {
      await toggle((index + j) % members.length);
      g.filters.push(await capture(index));
    }
    // Deselect all through the same popup to preserve its focus.
    for (let j = 0; j < members.length; j++) await toggle(j);
  }
}
