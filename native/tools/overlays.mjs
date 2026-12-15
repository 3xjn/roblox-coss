import { normalizeResponsiveForm } from "./responsive-form.mjs";
import { suggestions } from "./composer.mjs";
import { boxes, measureGrowth } from "./fields.mjs";
import { captureDrawerMenu, swipeOpen } from "./drawers.mjs";
import { mkdirSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { textLayouts } from "./wrapping.mjs";
import { inspect, attachIcons } from "./inspect.mjs";

// Only interaction drivers belong here. The real browser tree supplies children,
// text, slot names, sizes, action order and variants.
const drivers = {
  swipe: {
    trigger: "[data-slot=drawer-swipe-area]",
    root: "[data-slot=drawer-popup]",
    open: "swipe",
    examples: ["p-drawer-14"],
  },
  popover: {
    trigger: "[data-slot=popover-trigger]",
    root: "[data-slot=popover-popup]",
    open: "click",
    examples: ["p-popover-1", "p-popover-2"],
  },
  drawer: {
    trigger: "[data-slot=drawer-trigger]",
    root: "[data-slot=drawer-popup]",
    open: "click",
    examples: [
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15].map(
        (i) => "p-drawer-" + i,
      ),
      "p-composer-3",
    ],
  },
  sheet: {
    trigger: "[data-slot=sheet-trigger]",
    open: "click",
    root: "[data-slot=sheet-popup]",
  },
  dialog: {
    trigger: "[data-slot=dialog-trigger]",
    open: "click",
    root: "[data-slot=dialog-popup]",
    examples: [
      "p-dialog-1",
      "p-dialog-2",
      "p-dialog-3",
      "p-dialog-4",
      "p-dialog-5",
      "p-dialog-6",
    ],
  },
  "preview-card": {
    trigger: "main button",
    open: "hover",
    root: "[data-slot=preview-card-content]",
  },
  "alert-dialog": {
    trigger: "[data-slot=alert-dialog-trigger]",
    open: "click",
    root: "[data-slot=alert-dialog-popup]",
  },
};
async function captureLiterals(page, ids, result, key) {
  await page.locator("[data-example]").last().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    fullPage: true,
    path: "dist/particles/literals-" + key + ".png",
  });
  const snap = async (el) => {
    await el.evaluate((node) => {
      for (const anim of node.getAnimations({ subtree: true })) {
        if (anim.effect.getTiming().iterations !== Infinity) anim.finish();
      }
    });
    return el.evaluate(inspect);
  };
  for (const id of ids) {
    const el = page.locator('[data-example="' + id + '"] > *');
    const control = await snap(el);
    if (!["button", "span"].includes(control.tag))
      throw Error("Unhandled literal " + id);
    if (control.children.length) await attachIcons(el, control);
    result[id] = { control };
    if (control.tag === "button" && !control.disabled) {
      await el.hover();
      result[id].hover = await snap(el);
      await page.mouse.down();
      result[id].press = await snap(el);
      await page.mouse.up();
      await page.mouse.move(0, 0);
    }
  }
}

async function captureDialogForm(page, popup, tree, buttons, actions, capture) {
  const surface = tree.children[0];
  await attachIcons(popup, surface);
  const form = surface.children.find((n) => n.tag === "form");
  if (form?.style.display !== "contents")
    throw Error("Expected transparent form");
  const panel = popup.locator("[data-slot$=-panel]");
  const inputs = panel.locator("input,textarea");
  form.initialFocus = await inputs.evaluateAll((ns) =>
    ns.indexOf(document.activeElement),
  );
  await page.evaluate(() => document.activeElement.blur());
  const views = [];
  for (let i = 0; i <= (await inputs.count()); i++) {
    if (i) await inputs.nth(i - 1).focus();
    await settle(page);
    const view = await capture(panel);
    await popup.evaluate(
      (el) => (el.style.width = el.getBoundingClientRect().width - 48 + "px"),
    );
    const narrow = await capture(panel);
    await popup.evaluate((el) => el.style.removeProperty("width"));
    geometry(view, narrow, view.bounds, narrow.bounds);
    if (await panel.locator("textarea").count()) {
      await measureGrowth(inputs.first(), view, async () => {
        const tall = await capture(panel);
        // Centered dialogs translate as they grow. Measure local flow only.
        const shift = tall.bounds[1] - view.bounds[1];
        function localize(node) {
          node.bounds[1] -= shift;
          node.children.forEach(localize);
        }
        localize(tall);
        return tall;
      });
    }
    let index = 0;
    function prepare(n) {
      if (n.tag === "label") n.editorIndex = index;
      if (n.style.editor) {
        n.editorIndex = index++;
        n.text = "";
      }
      n.children.forEach(prepare);
    }
    prepare(view);
    if (index !== (await inputs.count()))
      throw Error("Unexpected dialog fields");
    views.push(view);
  }
  await page.evaluate(() => document.activeElement.blur());
  normalizeResponsiveForm(form, views);
  const [scroll, footer] = form.children;
  if (
    scroll.children[0].children[0].style.height !== views[0].style.height ||
    !footer.slot.endsWith("-footer")
  )
    throw Error("Unsupported scrolling form");
  form.views = views;
  const close = surface.children.find((n) => n.tag === "button");
  if (close) {
    close.style.closeOffset = [
      surface.bounds[0] + surface.bounds[2] - close.bounds[0] - close.bounds[2],
      close.bounds[1] - surface.bounds[1],
    ];
  }
  if (form.embeddedPanel) {
    for (const action of actions)
      if (action.slot === "button") action.passive = true;
    return;
  }
  if (actions.length !== (close ? 3 : 2))
    throw Error("Unexpected form actions");
  for (const [i, action] of actions.entries()) {
    const type = await buttons
      .nth(i)
      .evaluate((el) => (el.form ? el.type : null));
    action.submit = type === "submit";
    if (type === "button" && action.slot === "button") action.passive = true;
  }
}

// These upstream examples prevent submission without closing the popup.
// Verify this with an edited value before emitting a local submit action.
async function checkDialogSubmit(popup, buttons, actions, page) {
  const submit = actions.findIndex((n) => n.submit || n.passive);
  if (submit < 0) throw Error("Missing dialog submit");
  const input = popup.locator("input").first();
  await input.fill("Edited profile");
  await buttons.nth(submit).click();
  await settle(page);
  if (
    !(await popup.isVisible()) ||
    (await input.inputValue()) !== "Edited profile"
  )
    throw Error("Unsupported dialog submit behavior");
}

// Read placement from the CSS grid or flex container. Measure the width
// subtraction below max-width, including the inset variant's outer padding.
// Resolve the initial visible extent and the expanded position from Base UI.
async function captureSnap(page, popup, backdrop) {
  const offset = () =>
    popup.evaluate((el) =>
      parseFloat(el.style.getPropertyValue("--drawer-snap-point-offset")),
    );
  if (!((await offset()) > 0)) return;
  const { width, height } = page.viewportSize();
  async function measure() {
    await page.waitForTimeout(550);
    const box = await popup.boundingBox();
    const peek = page.viewportSize().height - box.y;
    if (Math.abs(box.height - peek - (await offset())) > 0.5)
      throw Error("Unsupported drawer snap geometry");
    return peek;
  }
  const peek = await measure();
  const opacity = await backdrop.evaluate((el) =>
    Number(getComputedStyle(el).opacity),
  );
  await page.setViewportSize({ width, height: height + 100 });
  if ((await measure()) !== peek)
    throw Error("Unsupported relative drawer snap point");
  await page.setViewportSize({ width, height });
  await measure();
  const bar = await popup.locator("[data-slot=drawer-bar]").boundingBox();
  await page.mouse.move(width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2, 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(550);
  if ((await offset()) !== 0) throw Error("Expected full drawer snap point");
  await page.mouse.move(width - 1, 1);
  return { peek, opacity };
}

async function captureDrawerComposer(page, id, popup, tree, form) {
  const surface = tree.children[0];
  const area = surface.children.find(
    (n) => n.children[0]?.children[0]?.slot === "scroll-area-viewport",
  );
  if (!area) throw Error("Drawer composer needs a scrollable history");
  // The flex-1 wrapper delegates its full box to the scroll viewport.
  area.children = area.children[0].children;
  surface.style.fillHeight = true;
  tree.style.y = surface.bounds[1] - tree.bounds[1];
  const left = form.bounds[0] - surface.bounds[0];
  const bottom =
    surface.bounds[1] + surface.bounds[3] - form.bounds[1] - form.bounds[3];
  surface.style.pb += bottom;
  const host = popup.locator("[data-slot=composer]");
  const box = host.locator("[data-slot=composer-input]");
  const send = host.locator("[data-slot=composer-submit]");
  const views = [];
  const all = (n) => [n, ...n.children.flatMap(all)];
  async function read(width) {
    await host.evaluate((n, width) => (n.style.width = width + "px"), width);
    await settle(page);
    const view = boxes(await host.evaluate(inspect));
    const nodes = all(view);
    const area = nodes.find((n) => n.slot === "composer-scroll-area");
    area.children = area.children.filter(
      (n) => n.slot === "scroll-area-viewport",
    );
    const input = nodes.find((n) => n.slot === "composer-input");
    input.text = "";
    input.style.editor.value = "";
    input.editorIndex = 0;
    input.children = [];
    return view;
  }
  for (const value of ["", "hi", "hi\nthere"]) {
    await box.fill(value);
    for (const focused of [false, true]) {
      if (focused) await box.focus();
      else await box.blur();
      const view = await read(form.bounds[2]);
      await attachIcons(host, view);
      const other = await read(320);
      geometry(view, other, view.bounds, other.bounds);
      view.x = [0, left];
      view.w = [1, form.bounds[2] - surface.bounds[2]];
      view.y = 0;
      const button = all(view).find((n) => n.slot === "composer-submit");
      button.fieldAction = button.disabled ? "disabled" : "send";
      if (button.disabled !== !value) throw Error("Unexpected submit state");
      if (value) {
        await send.hover();
        await settle(page);
        button.hover = await send.evaluate(inspect);
        await page.mouse.down();
        await settle(page);
        button.press = await send.evaluate(inspect);
        await page.mouse.move(1, 1);
        await page.mouse.up();
      }
      views.push(view);
    }
  }
  await host.evaluate((n) => n.style.removeProperty("width"));
  const menus = await suggestions(page, id, box, inspect, attachIcons);
  form.composerPlan = { views, menus, plan: "composer", count: 1, prefix: "" };
  form.unsupported.push(
    "drawer composer / native text metrics, token styling and long drafts",
  );
}

async function captureDock(popup, tree, docked) {
  const v = tree.style,
    s = tree.children[0].style;
  const viewport = popup.locator("[data-slot=scroll-area-viewport]").first();
  if (await viewport.count()) {
    s.scrollFade = await viewport.evaluate((el) => {
      const style = getComputedStyle(el);
      if (style.maskImage === "none") return 0;
      const size = style.getPropertyValue("--fade-size").trim();
      if (!size.endsWith("rem")) throw Error("Unsupported scroll fade " + size);
      return (
        parseFloat(size) *
        parseFloat(getComputedStyle(document.documentElement).fontSize)
      );
    });
  }
  if (!docked) {
    s.fillHeight = s.height === v.height - v.y - v.pb;
    if (!s.fillHeight) throw Error("Unsupported dialog scroll height");
    return;
  }
  if (v.display === "flex") {
    if (
      !["flow-start", "flow-end", "flex-start", "flex-end"].includes(v.justify)
    )
      throw Error("Unknown sheet alignment");
    v.anchor = 0;
    v.anchorX = v.justify.endsWith("end") ? 1 : 0;
    s.fillHeight = true;
    s.gutter = await popup.evaluate((el) => {
      const host = el.parentElement;
      const original = host.style.width;
      host.style.width = getComputedStyle(el).maxWidth;
      const c = getComputedStyle(host);
      const gap =
        host.clientWidth -
        parseFloat(c.paddingLeft) -
        parseFloat(c.paddingRight) -
        el.getBoundingClientRect().width;
      host.style.width = original;
      return gap;
    });
    if (s.width !== Math.min(s.maxWidth, v.width - v.x - v.pr - s.gutter))
      throw Error("Nonlinear sheet width");
  } else if (
    v.display === "grid" &&
    ["auto 1fr", "1fr auto"].includes(v.gridRows)
  ) {
    v.anchor = v.gridRows === "auto 1fr" ? 0 : 1;
  } else throw Error("Unknown sheet viewport");
}

async function capturePopover(page, popup, trigger, capture, path) {
  const editor = popup.locator("textarea");
  const count = await editor.count();
  const actions = popup.locator("button");
  const [side, align, focused] = await popup.evaluate((n) => [
    n.dataset.side,
    n.dataset.align,
    document.activeElement.localName,
  ]);
  if (
    side !== "bottom" ||
    align !== "center" ||
    count > 1 ||
    (count && focused !== "textarea")
  )
    throw Error("Unsupported popover placement or focus");
  const hover = [];
  for (const item of await actions.all()) {
    await item.hover();
    hover.push(await capture(item));
  }
  await page.mouse.move(1, 750);
  if (count) await editor.blur();
  const states = [];
  for (let i = 0; i <= count; i++) {
    if (i) await editor.focus();
    await settle(page);
    const panel = await capture(popup);
    geometry(panel, panel, panel.bounds, panel.bounds);
    await attachIcons(popup, panel);
    let k = 0;
    function prepare(node) {
      if (node.tag === "textarea") node.editorIndex = 0;
      if (node.tag === "button") {
        node.hover = hover[k++];
        if (node.slot === "popover-close") node.fieldAction = "close";
        else if (count && node.slot === "button") node.fieldAction = "button";
        else throw Error("Unrecognized popover action");
      }
      if (node.slot === "popover-title" || node.slot === "popover-description")
        node.style.inlineText = true;
      node.children.forEach(prepare);
    }
    prepare(panel);
    if (k !== hover.length || panel.children.length !== 1)
      throw Error("Unexpected popover contents");
    states.push(panel);
  }
  const [panel, focusedPanel] = states;
  panel.gap = panel.bounds[1] - trigger.bounds[1] - trigger.bounds[3];
  panel.margin = panel.bounds[0];
  await page.screenshot({ path });
  if (panel.gap < 0) throw Error("Unexpected popover gap");
  if (count) {
    await editor.fill("feedback");
    await actions.click();
    await settle(page);
    if (
      !(await popup.isVisible()) ||
      (await editor.inputValue()) !== "feedback"
    )
      throw Error("Feedback draft changed on submit");
  } else {
    await actions.last().click();
    await popup.waitFor({ state: "detached" });
  }
  return { trigger, popover: panel, ...(focusedPanel ? { focusedPanel } : {}) };
}

export async function captureParticles(browser, faces, inventory) {
  const examples = Object.keys(inventory.examples).filter((n) =>
    Object.entries(drivers).some(
      ([d, driver]) =>
        driver.examples?.includes(n) ?? n.startsWith("p-" + d + "-"),
    ),
  );
  const literals = Object.keys(inventory.examples).filter(
    (n) => inventory.examples[n].literalControl,
  );
  const all = [...examples, ...literals];
  const { css, code } = await browserBundle(
    all,
    ` const Demo=items[window.particle];createRoot(document.querySelector("main")).render(Demo?<Demo/>:window.literals.map(id=>{const Item=items[id];return <div key={id} data-example={id} style={{padding:4}}><Item/></div>}));`,
  );
  const result = {};
  mkdirSync("dist/particles", { recursive: true });
  for (const [size, width] of [
    ["wide", 1024],
    ["compact", 390],
    ["tablet", 700],
  ])
    for (const mode of ["dark", "light"]) {
      const key = mode + size;
      result[key] = {};
      for (const name of [...examples, "literals"]) {
        const drawerMenu = name === "p-drawer-13";
        const swipe = name === "p-drawer-14";
        if (size === "tablet" && name !== "p-drawer-12" && !drawerMenu)
          continue;
        if (drawerMenu && size === "wide") continue;
        const entryDriver =
          name === "p-drawer-12" && size === "wide"
            ? drivers.dialog
            : drivers[
                Object.keys(drivers).find(
                  (d) =>
                    drivers[d].examples?.includes(name) ??
                    name.startsWith("p-" + d + "-"),
                )
              ];
        const page = await browser.newPage({
          viewport: { width, height: 800 },
        });
        try {
          page.setDefaultTimeout(4000);
          page.on("pageerror", (e) => console.error(name, e));
          await page.setContent(documentHTML(mode, faces, css));
          await page.evaluate(
            ([n, ids]) => {
              window.particle = n;
              window.literals = ids;
            },
            [name, literals],
          );
          await page.addScriptTag({ content: code });
          if (name === "literals") {
            if (literals.length)
              await captureLiterals(page, literals, result[key], key);
            continue;
          }
          const menuDialog = name === "p-dialog-2";
          const triggers = page.locator(
            menuDialog ? "[data-slot=menu-trigger]" : entryDriver.trigger,
          );
          await triggers.first().waitFor();
          await page.evaluate(() => document.fonts.ready);
          const capture = async (locator) => {
            await page.evaluate(async () => {
              await new Promise(requestAnimationFrame);
              for (const a of document.getAnimations())
                if (a.effect.getTiming().iterations !== Infinity) a.finish();
            });
            return locator.evaluate(inspect);
          };
          const entries = await triggers.all();
          const grouped = entries.length > 1;
          const levels = [];
          if (grouped)
            result[key][name] = {
              group: await capture(page.locator("main > *")),
              branches: [],
            };
          for (const [index, trigger] of entries.entries()) {
            const confirmation = name === "p-dialog-4" && index === 1;
            const driver = confirmation ? drivers["alert-dialog"] : entryDriver;
            const button = await capture(trigger);
            if (drawerMenu) await attachIcons(trigger, button);
            await trigger.hover();
            button.hot = (await capture(trigger)).style;
            if (swipe) await swipeOpen(page, trigger, button);
            else if (driver.open === "click") await trigger.click();
            if (menuDialog) await page.getByRole("menuitem").click();
            await page
              .locator(driver.root)
              .nth(grouped || confirmation ? 0 : index)
              .waitFor();
            if (driver.open === "click") await page.mouse.move(width - 1, 1);
            await page.evaluate(async () => {
              await document.fonts.ready;
              await new Promise(requestAnimationFrame);
              await new Promise(requestAnimationFrame);
            });
            const popup = page.locator(driver.root).last();
            await popup.waitFor();
            if (driver === drivers.popover) {
              geometry(button, button, button.bounds, button.bounds);
              result[key][name] = await capturePopover(
                page,
                popup,
                button,
                capture,
                "dist/particles/" + name + "-" + key + ".png",
              );
              continue;
            }
            if (driver.open === "hover") {
              const card = await capture(popup);
              card.style.offset =
                card.bounds[1] - button.bounds[1] - button.bounds[3];
              await attachIcons(popup, card);
              result[key][name] = { trigger: button, card };
              await page.screenshot({
                path: "dist/particles/" + name + "-" + key + ".png",
              });
              continue;
            }
            const viewport = page
              .locator(driver.root.replace("-popup]", "-viewport]"))
              .last();
            const backdrop = page.locator("[data-slot$=-backdrop]");
            const snap =
              driver === drivers.drawer
                ? await captureSnap(page, popup, backdrop)
                : undefined;
            const tree = await capture(viewport);
            const docked =
              driver === drivers.sheet || driver === drivers.drawer || swipe;
            if (!docked)
              tree.style.anchor = await popup.evaluate((el) => {
                const v = el.parentElement,
                  c = getComputedStyle(v);
                const rows = v
                  .computedStyleMap()
                  .get("grid-template-rows")
                  .toString();
                const match = /^([\d.]+)fr auto(?: ([\d.]+)fr)?$/.exec(rows);
                if (!match) throw Error("Unsupported modal grid: " + rows);
                return (
                  Number(match[1]) / (Number(match[1]) + Number(match[2] ?? 0))
                );
              });
            tree.children = tree.children.filter(
              (n) => n.slot !== "span" || n.text || n.children.length,
            );
            if (
              tree.children.length !== 1 ||
              tree.children[0].slot !== driver.root.slice(11, -1)
            )
              throw Error(
                "Unexpected viewport: " +
                  JSON.stringify(tree.children.map((n) => n.slot)),
              );
            const surface = tree.children[0];
            // Reuse the form layout compiler for standalone field grids. These
            // panels have no HTML form, so Save has no submit behavior.
            const scrollIndex = surface.children.findIndex(
              (n) =>
                n.children[0]?.children[0]?.children[0]?.style.display ===
                "grid",
            );
            if (scrollIndex >= 0) {
              const pair = surface.children.splice(scrollIndex, 2);
              if (!pair[1].slot.endsWith("-footer"))
                throw Error("Missing grid footer");
              surface.children.splice(scrollIndex, 0, {
                tag: "form",
                slot: "form",
                style: { display: "contents" },
                embeddedPanel: true,
                children: pair,
                unsupported: [],
              });
            }
            const scrollDialog =
              scrollIndex < 0 &&
              !docked &&
              (await popup.locator("[data-slot=dialog-panel]").count()) &&
              !(await popup.locator("form").count());
            if (docked || scrollDialog) {
              await captureDock(popup, tree, docked);
              if (snap) tree.children[0].style.snap = snap;
              else if (name === "p-drawer-9")
                throw Error("Missing initial drawer snap point");
              const paragraphs = popup.locator(
                "[data-slot$=-description], [data-slot$=-panel] p:not(:has(strong)), [data-slot$=-panel] p > strong, [data-slot$=-panel] li",
              );
              const tables = await paragraphs.evaluateAll(textLayouts);
              function layout(n) {
                if (
                  n.slot.endsWith("-panel") &&
                  n.children.length === 1 &&
                  n.children[0].tag === "nav"
                ) {
                  const [x, , w] = n.children[0].bounds;
                  n.style.x = x - n.bounds[0];
                  n.style.pr = n.bounds[2] - n.style.x - w;
                }
                if (
                  n.tag === "p" &&
                  n.children.length === 1 &&
                  n.children[0].tag === "strong"
                ) {
                  const strong = n.children[0];
                  n.text = strong.text;
                  n.children = [];
                  n.style = {
                    ...strong.style,
                    width: n.style.width,
                    height: n.style.height,
                  };
                }
                if (n.tag === "p" || n.tag === "li") {
                  const p = n;
                  // Use UTF-8 byte offsets for Luau string.sub.
                  p.style.breaks = tables.shift().map(([min, height, text]) => {
                    let start = 0;
                    const offsets = [];
                    for (const line of text.split("\n")) {
                      if (!p.text.startsWith(line, start))
                        throw Error("Unmatched paragraph break");
                      start += line.length;
                      if (start === p.text.length) break;
                      const boundary =
                        Buffer.byteLength(p.text.slice(0, start)) + 1;
                      // Positive replaces a space. Negative inserts a break without consuming a byte.
                      if (p.text[start] === " ") {
                        offsets.push(boundary);
                        start++;
                      } else offsets.push(-boundary);
                    }
                    if (start !== p.text.length)
                      throw Error("Truncated paragraph");
                    return [min, height, ...offsets];
                  });
                } else n.children.forEach(layout);
              }
              layout(tree);
              if (tables.length) throw Error("Unmatched paragraph");
            }
            tree.children[0].style.enter = await popup.evaluate((el) => {
              el.setAttribute("data-starting-style", "");
              for (const a of el.getAnimations()) a.finish();
              const c = getComputedStyle(el);
              const transform = new DOMMatrixReadOnly(
                c.transform === "none" ? undefined : c.transform,
              );
              const res = {
                scale: parseFloat(c.scale) || 1,
                dx: parseFloat(c.translate) || 0,
                dy: parseFloat(c.translate.split(" ")[1]) || 0,
              };
              if (el.dataset.slot === "drawer-popup") {
                const { width, height } = el.getBoundingClientRect();
                const x = Math.sign(transform.m41),
                  y = Math.sign(transform.m42);
                if (Math.abs(x) + Math.abs(y) !== 1)
                  throw Error("Expected axis-aligned drawer transform");
                res.slide = [
                  x,
                  y,
                  Math.round(transform.m41 - x * width),
                  Math.round(transform.m42 - y * height),
                ];
              }
              el.removeAttribute("data-starting-style");
              for (const a of el.getAnimations()) a.finish();
              return res;
            });
            const buttons = viewport.locator(
              swipe ? "button,a" : "button, a[data-slot$=-close]",
            );
            const actions = [];
            function collect(n) {
              if (
                n.tag === "button" ||
                (n.tag === "a" && (swipe || n.slot.endsWith("-close")))
              )
                actions.push(n);
              n.children.forEach(collect);
            }
            collect(tree);
            const composer = tree.children[0].children.find(
              (n) => n.slot === "composer",
            );
            const hasForm =
              !composer &&
              tree.children[0].children.some((n) => n.tag === "form");
            if (menuDialog) {
              await attachIcons(popup, surface);
              const close = surface.children.find((n) => n.tag === "button");
              close.style.closeOffset = [
                surface.bounds[0] +
                  surface.bounds[2] -
                  close.bounds[0] -
                  close.bounds[2],
                close.bounds[1] - surface.bounds[1],
              ];
              surface.menuTrigger = true;
            } else if (composer) {
              actions.length = 0;
            } else if (hasForm) {
              await captureDialogForm(
                page,
                popup,
                tree,
                buttons,
                actions,
                capture,
              );
            } else if (drawerMenu) {
              await captureDrawerMenu(page, popup, surface);
            } else if (driver === drivers.drawer || swipe) {
              const surface = tree.children[0];
              const area = surface.children.find(
                (n) => n.children[0]?.slot === "scroll-area-viewport",
              );
              if (
                area &&
                area.children[0].children[0].style.height > area.style.height
              ) {
                if (
                  surface.style.height !==
                  tree.style.height - tree.style.y - tree.style.pb
                )
                  throw Error("Unexpected drawer overflow");
                surface.style.fillHeight = true;
              }
              for (const action of actions) {
                if (swipe && action.tag === "a") {
                  action.passive = true;
                  continue;
                }
                if (
                  action.slot === "drawer-close" ||
                  action.slot === "drawer-trigger"
                )
                  continue;
                if (action.children[0]?.tag !== "svg")
                  throw Error("Unsupported Drawer action");
                await attachIcons(popup, surface);
                action.style.closeOffset = [
                  surface.bounds[0] +
                    surface.bounds[2] -
                    action.bounds[0] -
                    action.bounds[2],
                  action.bounds[1] - surface.bounds[1],
                ];
              }
            } else if (scrollDialog) {
              if (
                actions.length !== 2 ||
                actions[0].slot !== "dialog-close" ||
                actions[1].slot !== "button"
              )
                throw Error("Unexpected terms actions");
              actions[1].passive = true;
            } else if (driver === drivers.sheet) {
              if (actions.length) throw Error("Unhandled Sheet action");
            } else if (actions.length !== 2)
              throw Error("Expected cancel and confirm actions in " + name);
            if (driver === drivers["alert-dialog"])
              actions.at(-1).primary = true;
            for (let i = 0; !drawerMenu && i < actions.length; i++) {
              await buttons.nth(i).hover();
              actions[i].hot = (await capture(buttons.nth(i))).style;
            }
            await page.mouse.move(width - 1, 1);
            if (hasForm) {
              const form = tree.children[0].children.find(
                (n) => n.tag === "form",
              );
              if (form.initialFocus >= 0)
                await popup
                  .locator("input,textarea")
                  .nth(form.initialFocus)
                  .focus();
              await settle(page);
            }
            await page.screenshot({
              path:
                "dist/particles/" +
                name +
                (grouped || index ? "-" + index : "") +
                "-" +
                key +
                ".png",
            });
            const branch = {
              trigger: button,
              viewport: tree,
              backdrop: await capture(backdrop),
            };
            if (composer)
              await captureDrawerComposer(page, name, popup, tree, composer);
            const form = surface.children.find((n) => n.tag === "form");
            if (hasForm && !form.embeddedPanel && name !== "p-dialog-4")
              await checkDialogSubmit(popup, buttons, actions, page);
            if (
              form?.embeddedPanel &&
              !(await popup.locator("input").count())
            ) {
              // Read-only grids expose labels as plain text.
              form.initialFocus = -1;
            }
            if (!grouped) {
              for (const [i, parent] of levels.entries()) {
                const target = page.locator(entryDriver.root).nth(i);
                const painted = await capture(target);
                const [scale, dx, dy] = await target.evaluate((el) => {
                  const front = [
                    ...document.querySelectorAll("[data-slot$=-popup]"),
                  ]
                    .at(-1)
                    .getBoundingClientRect();
                  const bounds = el.getBoundingClientRect(),
                    s = getComputedStyle(el);
                  const side =
                    el.dataset.slot === "drawer-popup" &&
                    el.dataset.position === "right";
                  const matrix =
                    s.transform === "none"
                      ? new DOMMatrix()
                      : new DOMMatrix(s.transform);
                  const horizontal =
                    side || Math.abs(matrix.m41) > Math.abs(matrix.m42);
                  return [
                    parseFloat(s.scale) || matrix.a,
                    horizontal ? Math.round(bounds.left - front.left) : 0,
                    !horizontal && el.dataset.slot === "drawer-popup"
                      ? Math.round(bounds.top - front.top)
                      : 0,
                  ];
                });
                const style = parent.viewport.children[0].style;
                (style.stack ??= []).push([
                  scale,
                  dx,
                  dy,
                  ...painted.style.bg.slice(0, 3),
                ]);
              }
              if (name === "p-dialog-4") {
                const action = actions.find((n) => n.slot === "button");
                if (!action) throw Error("Missing draft action");
                action.finish = true;
                if (!confirmation) {
                  surface.confirmDraft = true;
                  await popup.locator("textarea").fill("Unsaved draft");
                  entries.push(popup.locator("[data-slot=dialog-close]"));
                } else {
                  surface.confirmation = true;
                  const source = page.locator(entryDriver.root);
                  const editor = source.locator("textarea");
                  await popup.locator("[data-slot=alert-dialog-close]").click();
                  await popup.waitFor({ state: "detached" });
                  if ((await editor.inputValue()) !== "Unsaved draft")
                    throw Error("Lost draft on return");
                  await source.locator("[data-slot=dialog-close]").click();
                  await popup.locator("[data-slot=button]").click();
                  await source.waitFor({ state: "detached" });
                  await page.locator(entryDriver.trigger).click();
                  if ((await editor.inputValue()) !== "")
                    throw Error("Discard kept draft");
                  await editor.fill("Send draft");
                  await source.locator("[data-slot=button]").click();
                  await source.waitFor({ state: "detached" });
                  await page.locator(entryDriver.trigger).click();
                  if ((await editor.inputValue()) !== "")
                    throw Error("Send kept draft");
                }
              }
              levels.push(branch);
              const next = actions.find((n) => n.slot.endsWith("-trigger"));
              if (next) {
                if (entries.length > 3) throw Error("Unexpected overlay depth");
                next.nextLevel = index + 1;
                entries.push(
                  popup.locator(
                    drawerMenu
                      ? "[data-slot=drawer-menu-trigger]"
                      : driver.trigger,
                  ),
                );
              }
            }
            if (grouped) {
              result[key][name].branches.push(branch);
              await page.keyboard.press("Escape");
              await popup.waitFor({ state: "detached" });
            } else
              result[key][name] =
                levels.length === 1
                  ? branch
                  : { nested: true, branches: levels };
          }
        } finally {
          await page.close();
        }
      }
    }
  for (const theme of ["light", "dark"]) {
    const wide = result[theme + "wide"],
      compact = result[theme + "compact"];
    const id = "p-drawer-12";
    if (wide[id]) {
      const dialog = wide[id];
      // At 640–799 px the drawer is still active with sm styling.
      wide[id] = {
        responsive: true,
        branches: [dialog, result[theme + "tablet"][id]],
      };
      compact[id] = { responsive: true, branches: [dialog, compact[id]] };
    }
    const menu = "p-drawer-13";
    if (compact[menu]) {
      wide[menu] = result[theme + "tablet"][menu];
      for (const demo of [wide[menu], compact[menu]]) {
        if (!demo.nested || demo.branches.length !== 3)
          throw Error("Missing menu levels");
        demo.drawerMenu = true;
      }
    }
    delete result[theme + "tablet"];
  }
  return result;
}
