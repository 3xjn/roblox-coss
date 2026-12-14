import ts from "typescript";
import { registry } from "./registry.mjs";
import { intervals, prepare } from "./content.mjs";
import { readFileSync, writeFileSync } from "node:fs";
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
async function captureAssistant({
  page,
  popup,
  resize,
  inspect,
  attachIcons,
  head,
  slot,
}) {
  const states = {};
  async function snapshot(footerOnly = false) {
    await settle(page);
    const view = await popup.evaluate(inspect);
    await attachIcons(popup, view);
    await resize(view.bounds[2] - 16);
    const small = await popup.evaluate(inspect);
    await resize(0);
    const [header, panel, footer] = view.children;
    // The reply body is sampled separately at each wrap interval below.
    // Resizing it here can change the number of lines in the scroll area.
    if (footerOnly)
      geometry(footer, small.children[2], view.bounds, small.bounds);
    else geometry(view, small, view.bounds, small.bounds);
    footer.partial = true;
    footer.y = 0;
    return { header, panel, footer, view, small };
  }
  async function action(header, kind) {
    const target = popup.locator("button").first();
    await target.hover();
    await settle(page);
    const button = find(header, "button");
    button.commandAction = kind;
    button.hover = await target.evaluate(inspect);
    await page.mouse.move(1, 700);
    await settle(page);
  }
  await action(head, "ask");
  const missing = await snapshot();
  states.missing = prepare(find(missing.panel, "command-empty"));
  states.missingFooter = missing.footer;
  const strong = find(states.missing, "strong");
  strong.commandAction = "query";
  strong.x = [0, 0];
  strong.w = [1, 0];
  await slot("autocomplete-input").fill("");
  await page.keyboard.press("Tab");
  const idle = await snapshot();
  states.aiHead = idle.header;
  states.aiField = find(idle.header, "input");
  geometry(
    states.aiField,
    find(idle.small, "input"),
    idle.view.bounds,
    idle.small.bounds,
  );
  find(idle.header, "input-control").children = [];
  await action(idle.header, "back");
  function content(panel) {
    const body = find(panel, "scroll-area-content").children[0];
    body.x = [0, 0];
    body.w = [1, 0];
    body.y = 0;
    return body;
  }
  states.idle = content(idle.panel);
  states.idleFooter = idle.footer;
  // Hold the actual mock request pending until its loading state has been captured.
  const ai = page.locator("input[aria-label='AI query input']");
  await ai.fill("zzzzzz");
  await page.evaluate(() => {
    const timeout = window.setTimeout;
    window.setTimeout = (cb, ms, ...args) => {
      if (ms >= 1000 && !window.finishReply) {
        window.finishReply = () => cb(...args);
        window.delay = ms;
        return -1;
      }
      return timeout(cb, ms, ...args);
    };
    window.restoreTimer = () => (window.setTimeout = timeout);
  });
  await ai.press("Enter");
  await settle(page);
  await page.evaluate(() => window.restoreTimer());
  const period = await slot("command-footer")
    .locator("svg")
    .evaluate((el) => {
      const spin = el.getAnimations()[0];
      const duration = spin.effect.getTiming().duration;
      for (const a of document.getAnimations())
        if (a.effect.getTiming().iterations === Infinity) {
          a.pause();
          a.currentTime = 0;
        }
      return duration / 1000;
    });
  const busy = await snapshot();
  states.busy = content(busy.panel);
  states.busyFooter = busy.footer;
  const spin = find(states.busyFooter, "svg");
  spin.commandAction = "spin";
  spin.period = period;
  states.busy.delay = await page.evaluate(() => {
    window.finishReply();
    return window.delay / 1000;
  });
  await settle(page);
  const ready = await snapshot(true);
  states.replyFooter = ready.footer;
  const query = find(ready.footer, "span");
  query.commandAction = "submitted";
  const line = ready.footer.children[0];
  line.w = [1, -2 * line.x[1]];
  query.w = [1, -query.x[1]];
  const links = await popup
    .locator("a")
    .evaluateAll((els) => els.map((el) => el.getAttribute("href")));
  states.replyFooter.unsupported.push(
    ...links.map((url) => "navigation " + url),
  );
  // Isolate the source response from the dialog width cap during layout sampling.
  const body = await slot("scroll-area-content")
    .locator(":scope > div")
    .first()
    .elementHandle();
  await body.evaluate((el) => {
    const wrap = document.createElement("div");
    el.before(wrap);
    wrap.append(el);
  });
  const layouts = [];
  const read = async (w) => {
    await body.evaluate(
      (el, w) => (el.parentElement.style.width = w + "px"),
      w,
    );
    return prepare(await body.evaluate(inspect));
  };
  for (const [a, b] of await body.evaluate(intervals, [240, 574])) {
    const n = await read(b),
      other = await read(a);
    geometry(n, other, n.bounds, other.bounds);
    n.w = [1, 0];
    n.style.minContainer = a;
    layouts.push(n);
  }
  states.reply = layouts;
  await page.keyboard.press("Escape");
  await settle(page);
  return states;
}

export async function captureCommands(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter((n) =>
    /^p-command-\d+$/.test(n),
  );
  // The second particle keeps its filter metadata module-private.
  const path = registry + "/particles/p-command-2.tsx";
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const groups = source.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => s.declarationList.declarations)
    .find((d) => d.name.getText() === "commandGroups")
    .initializer.getText();
  const { code, css } = await browserBundle(
    ids,
    `
 import {groupedItems} from "@/registry/default/particles/p-command-1";
 import {flushSync} from "react-dom";
 const commandGroups=${groups};
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>));return id==="p-command-1"?groupedItems:commandGroups};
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
        const ai = id === "p-command-2";
        if (ai) {
          await button.click();
          await page.mouse.move(1, 700);
        } else await page.keyboard.press("Control+j");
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
        const [head, panel] = view.children;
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
            row.terms = ai
              ? [items[i].value, items[i].label, ...items[i].keywords]
              : [items[i].value];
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
        const states = ai
          ? await captureAssistant({
              page,
              popup,
              resize,
              inspect,
              attachIcons,
              head,
              slot,
            })
          : undefined;
        const empty =
          states?.missing ?? (await slot("command-empty").evaluate(inspect));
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
        if (states) Object.assign(out[id], states);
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
