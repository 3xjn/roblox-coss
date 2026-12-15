import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { measureOptions, captureSelects } from "./selects.mjs";
import { boxes, measureGrowth } from "./fields.mjs";
import { readTip } from "./tips.mjs";
import { defaults } from "./numbers.mjs";
import { embedAvatar } from "./avatars.mjs";
import { textLayouts } from "./wrapping.mjs";

// Reject custom event handlers until their behavior can be lowered.
function plan(id) {
  if (id === "p-drawer-13") return { drawer: true };
  if (id === "p-dialog-2") return { dialog: true };
  if (id === "p-input-10") return { inputMenu: true, popover: true };
  if (/^p-input-group-(17|18)$/.test(id)) return { inputMenu: true };
  if (id === "p-popover-3") return { shared: true };
  if (id === "p-group-11" || id === "p-popover-4") return { popover: true };
  if (!/^p-(group|menu|context-menu|breadcrumb)-\d+$/.test(id)) return;
  const source = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const ast = ts.createSourceFile(
    id + ".tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  let hover = false,
    nested = false,
    select = false;
  const trail = id.startsWith("p-breadcrumb-");
  const group = id.startsWith("p-group-");
  const unsupported = ts.forEachChild(ast, function visit(node) {
    if (
      ts.isCallExpression(node) &&
      !(trail && node.expression.getText(ast) === "items.map") &&
      !(
        group &&
        /^\w+\.map$/.test(node.expression.getText(ast)) &&
        ts.isJsxExpression(node.parent) &&
        ts.isJsxElement(node.parent.parent) &&
        node.parent.parent.openingElement.tagName.getText(ast) === "SelectPopup"
      )
    )
      return true;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast);
      if ((trail || group) && /^Select(Trigger|Item|Popup|Value)?$/.test(tag)) {
        select = true;
      } else if (
        !(group && select && tag === "span") &&
        !/^(div|Link|Breadcrumb(Item|Page|List|Link|Separator|Ellipsis)?|Group(Text|Separator)?|Input|Label|NumberField(Input|Group)?|Button|\w+Icon|(Context)?Menu(Trigger|Popup|Item|LinkItem|Group|GroupLabel|Separator|Shortcut|CheckboxItem|RadioGroup|RadioItem|Sub|SubTrigger|SubPopup)?)$/.test(
          tag,
        )
      )
        return true;
      if (tag === "MenuSubTrigger") nested = true;
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || /^on[A-Z]/.test(attr.name.getText(ast)))
          return true;
        if (attr.name.getText(ast) === "openOnHover") hover = true;
      }
    }
    return ts.forEachChild(node, visit);
  });
  if (!unsupported)
    return {
      hover,
      nested,
      select: trail && select,
      trail,
      pickers: group && select,
    };
}
const flat = (n) => [n, ...n.children.flatMap(flat)];
const targets = (n) =>
  flat(n).filter(
    (c) =>
      (c.tag === "button" && c.slot !== "select-trigger") ||
      c.tag === "a" ||
      c.slot === "context-menu-trigger",
  );
const lines = (n) => flat(n).filter((c) => c.slot === "separator");
function prepare(n, opacity = 1) {
  // A synthetic text fragment already shares its parent's opacity.
  n.style.opacity = n.tag === "#text" ? opacity : n.style.opacity * opacity;
  n.children = n.children.filter(
    (c) => !c.screenReaderOnly && (c.tag !== "input" || c.bounds[2] > 1),
  );
  if (n.style.sides.some((side) => side !== n.style.sides[0])) n.partial = true;
  if (
    [
      "menu-sub-trigger",
      "context-menu-sub-trigger",
      "menu-label",
      "context-menu-label",
      "menu-link-item",
      "context-menu-link-item",
      "menu-item",
      "context-menu-item",
      "label",
    ].includes(n.slot) &&
    n.text
  )
    n.style.inlineText = true;
  for (const child of n.children) {
    prepare(child, n.style.opacity);
    if (/^menuitem(checkbox|radio)$/.test(n.role) && child.text)
      child.style.inlineText = ["start", "left"].includes(
        child.style.textAlign,
      );
  }
  return n;
}
// Follow the browser's checked masks, including the empty selection. These
// groups retain their state after dismissal, unlike an unmounted menu.
async function joinedPopover(page, main, inspect, attachIcons) {
  const trigger = main.locator("[data-slot=popover-trigger]");
  const panel = page.locator("[data-slot=popover-popup]");
  const checks = panel.locator("[role=checkbox]");
  const actions = panel.locator("[data-slot=popover-close]");
  await main.evaluate((n) => (n.style.marginInline = "auto 0"));
  await trigger.click();
  await panel.waitFor();
  await settle(page);
  const anchor = await trigger.boundingBox();
  const rect = await panel.boundingBox();
  const align = await panel.getAttribute("data-align");
  if (
    !["start", "end"].includes(align) ||
    (await panel.getAttribute("data-side")) !== "bottom"
  )
    throw Error("Unexpected grouped popover placement");
  const gap = Math.round(rect.y - anchor.y - anchor.height);
  const offset = align === "start" ? Math.round(rect.x - anchor.x) : 0;
  let margin = Math.round(page.viewportSize().width - rect.x - rect.width);
  if (align === "start") {
    await main.evaluate((n) => (n.style.marginInline = ""));
    await settle(page);
    margin = Math.round((await panel.boundingBox()).x);
  }
  const count = await checks.count();
  if (
    count > 3 ||
    (await actions.count()) !== (count ? 2 : 0) ||
    gap < 0 ||
    margin < 0
  )
    throw Error("Unsupported grouped popover");
  const selected = () =>
    checks.evaluateAll((ns) =>
      ns.reduce(
        (mask, n, i) =>
          mask | (Number(n.getAttribute("aria-checked") === "true") << i),
        0,
      ),
    );
  const initial = await selected();
  const description = panel.locator("[data-slot=popover-description]");
  const multiline = await description.evaluate(
    (n) => n.offsetHeight > parseFloat(getComputedStyle(n).lineHeight),
  );
  const [layouts] = multiline ? await description.evaluateAll(textLayouts) : [];
  const views = [];
  const hover = [];
  for (const button of await actions.all()) {
    await button.hover();
    await settle(page);
    hover.push(prepare(await button.evaluate(inspect)));
  }
  for (let step = 0; step < 2 ** count; step++) {
    const mask = initial ^ step ^ (step >> 1);
    if (step) {
      const bit = Math.log2(mask ^ (await selected()));
      await panel.locator("label").nth(bit).click();
    }
    await page.mouse.move(1, 750);
    await settle(page);
    if ((await selected()) !== mask)
      throw Error("Unexpected popover selection");
    const view = prepare(await panel.evaluate(inspect));
    geometry(view, view, view.bounds, view.bounds);
    await attachIcons(panel, view);
    let row = 0,
      action = 0;
    for (const n of flat(view)) {
      if (n.slot === "popover-title" || n.slot === "popover-description")
        n.style.inlineText = true;
      if (layouts && n.slot === "popover-description") {
        const [, height, text] = layouts.findLast(
          ([min]) => min <= n.bounds[2],
        );
        if (height !== n.bounds[3]) throw Error("Unexpected popover wrapping");
        n.text = text;
      }
      if (n.tag === "label") {
        const box = flat(n).find((c) => c.slot === "checkbox");
        box.focusIndex = row;
        if (box.children.length !== ((mask >> row) & 1))
          throw Error("Unexpected checkmark");
        if (box.children.length) box.children[0].slot = "Check";
        n.popupChoice = mask ^ (1 << row++);
      }
      if (n.slot === "popover-close") {
        if (!!n.disabled !== (mask === 0))
          throw Error("Unexpected disabled state");
        n.popupClose = true;
        if (!n.disabled) n.hover = hover[action];
        action++;
      }
    }
    if (row !== count || action !== hover.length)
      throw Error("Unexpected popover layout");
    views[mask] = view;
  }
  if (count) {
    const mask = await selected();
    await actions.last().click();
    await panel.waitFor({ state: "detached" });
    await trigger.click();
    await checks.first().waitFor();
    if ((await selected()) !== mask)
      throw Error("Popover did not retain selection");
  }
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "detached" });
  return { initial, gap, margin, views, align, offset };
}

// Shared handles swap the panel payload while keeping one overlay open.
// Capture the fallback DOM and embed the same pinned image as Avatar.
async function sharedPopover(page, main, inspect, attachIcons) {
  const trigger = main.locator("[data-slot=popover-trigger]");
  const panel = page.locator("[data-slot=popover-popup]");
  const views = [];
  let url;
  const pattern = "https://images.unsplash.com/**";
  const intercept = (route) => {
    url = route.request().url();
    return route.abort();
  };
  await page.route(pattern, intercept);
  await main.evaluate((n) => (n.style.marginInline = ""));
  let gap, margin;
  try {
    for (const button of await trigger.all()) {
      const title = await button.getAttribute("aria-label");
      const anchor = await button.boundingBox();
      await button.click();
      await page.getByRole("dialog", { name: title, exact: true }).waitFor();
      await page.mouse.move(1, 750);
      await panel.evaluate(async (n) => {
        await Promise.all(
          n.getAnimations({ subtree: true }).map((a) => a.finished),
        );
      });
      await settle(page);
      if (
        await panel.evaluate(
          (n) => n.dataset.side !== "bottom" || n.dataset.align !== "center",
        )
      )
        throw Error("Unexpected shared anchor");
      const view = prepare(await panel.evaluate(inspect));
      geometry(view, view, view.bounds, view.bounds);
      await attachIcons(panel, view);
      const offset = view.bounds[1] - anchor.y - anchor.height;
      gap ??= offset;
      margin ??= view.bounds[0];
      if (gap !== offset || margin !== view.bounds[0])
        throw Error("Inconsistent shared placement");
      for (const n of flat(view)) {
        if (n.slot === "avatar-fallback") {
          if (!url) throw Error("Missing shared avatar");
          await embedAvatar(page, n, { url, size: n.bounds[2] });
        } else if (n.tag === "button") {
          const action = panel.getByRole("button");
          await action.hover();
          await settle(page);
          n.hover = prepare(await action.evaluate(inspect));
          n.popupPassive = true;
          await action.click();
          if (!(await panel.isVisible()))
            throw Error("Expected passive profile action");
        } else if (n.text) n.style.inlineText = true;
      }
      views.push(view);
    }
    if (views.length !== 2 || !flat(views[1]).some((n) => n.photo))
      throw Error("Missing profile payload");
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
    return { initial: 0, shared: true, views, gap, margin };
  } finally {
    await page.unroute(pattern, intercept);
  }
}

export async function captureJoined(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const plans = new Map();
  for (const id of Object.keys(inventory.examples)) {
    const p = plan(id);
    if (p) plans.set(id, p);
  }
  const ids = [...plans.keys()];
  const embedded = ids.filter((id) => plans.get(id).select);
  const selects = embedded.length
    ? await captureSelects(
        browser,
        faces,
        inventory,
        inspect,
        attachIcons,
        embedded,
      )
    : {};
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
 `,
  );
  const hoverDelay =
    Number(
      readFileSync(
        "node_modules/@base-ui/react/menu/trigger/MenuTrigger.js",
        "utf8",
      ).match(/delay = (\d+),/)[1],
    ) / 1000;
  const subDelay =
    Number(
      readFileSync(
        "node_modules/@base-ui/react/menu/submenu-trigger/MenuSubmenuTrigger.js",
        "utf8",
      ).match(/delay = (\d+),/)[1],
    ) / 1000;
  const out = {};
  async function mode(theme, width) {
    const result = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 1200 } });
    try {
      page.setDefaultTimeout(3500);
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      // Inspect the resulting href without leaving the isolated fixture.
      await page.evaluate(() =>
        document.addEventListener(
          "click",
          (e) => {
            if (e.target.closest("a")) e.preventDefault();
          },
          true,
        ),
      );
      const main = page.locator("main"),
        root = page.locator("main > *"),
        inputs = main.locator("input:not([type=number]),textarea");
      const read = async (w) => {
        await main.evaluate((n, w) => (n.style.width = w + "px"), w);
        const tree = await root.evaluate(inspect);
        return prepare(tree.slot === "input-group" ? boxes(tree) : tree);
      };
      for (const id of ids)
        try {
          if (plans.get(id).drawer && width === 390) {
            result[id] = undefined;
            continue;
          }
          await main.evaluate((n) => (n.style.marginInline = ""));
          await page.mouse.move(2, 740);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          if (plans.get(id).pickers) {
            result[id] = await pickerGroup(
              page,
              main,
              root,
              read,
              inspect,
              attachIcons,
            );
            continue;
          }
          const wide = await read(1024);
          const row = flat(wide).find((n) => n.slot === "group");
          const { trail, select } = plans.get(id);
          const end = wide.children[0]?.children.at(-1)?.bounds;
          const inputMenu = plans.get(id).inputMenu;
          const cap = inputMenu
            ? 360
            : trail
              ? Math.ceil(end[0] + end[2] - wide.bounds[0])
              : plans.get(id).shared
                ? targets(wide).at(-1).bounds[0] +
                  targets(wide).at(-1).bounds[2] -
                  wide.bounds[0]
                : plans.get(id).popover
                  ? row.bounds[0] + row.bounds[2] - wide.bounds[0]
                  : (row ?? wide).bounds[2];
          const g = (result[id] = { views: [], cap });
          if (inputMenu) g.fluid = true;
          const count = trail ? 0 : await inputs.count();
          const nums = await main
            .locator("input[type=number]")
            .evaluateAll((ns) =>
              ns.map((n) => ({
                disabled: n.disabled,
                step: Number(n.step),
                currency: false,
              })),
            );
          if (nums.length) {
            g.timing = defaults();
            for (const [i, spec] of nums.entries()) {
              const box = inputs.nth(i);
              for (const [key, name] of [
                ["Alt", "small"],
                ["Shift", "large"],
              ]) {
                await box.fill("0");
                await box.press(key + "+ArrowUp");
                await settle(page);
                spec[name] = Number(await box.inputValue());
              }
              await box.fill("");
              await box.blur();
            }
            g.numbers = nums;
          }
          for (let state = 0; state <= count; state++) {
            if (state) await inputs.nth(state - 1).focus();
            await settle(page);
            const min = trail ? cap : Math.min(180, cap);
            const other = await read(min),
              view = await read(cap);
            geometry(view, other, [0, 0, cap, 800], [0, 0, min, 800]);
            if (inputMenu)
              await measureGrowth(inputs.first(), view, () => read(cap));
            await attachIcons(root, view);
            if (trail) {
              const list = view.children[0];
              if (
                list.slot !== "breadcrumb-list" ||
                list.style.display !== "flex"
              )
                throw Error("Unexpected breadcrumb structure");
              // Measure the actual CSS flex lines, storing only widths at
              // which alignment, wrapping or the block height changes.
              view.trail = await root.evaluate((nav, cap) => {
                const items = Array.from(nav.querySelector("ol").children);
                const parent = nav.parentElement;
                const states = [];
                const minimum = Math.ceil(
                  Math.max(
                    ...items.map((n) => n.getBoundingClientRect().width),
                  ),
                );
                let previous;
                for (let width = minimum; width <= cap; width++) {
                  parent.style.width = width + "px";
                  const { x, y, height } = nav.getBoundingClientRect();
                  const points = items.map((n) => {
                    const box = n.getBoundingClientRect();
                    return [Math.round(box.x - x), Math.round(box.y - y)];
                  });
                  const key = JSON.stringify([height, points]);
                  if (previous !== key) states.push({ width, height, points });
                  previous = key;
                }
                return states.reverse();
              }, cap);
              list.children.forEach((c, i) => (c.crumb = i));
              if (select) {
                const trigger = flat(view).find(
                  (n) => n.slot === "select-trigger",
                );
                trigger.embedded =
                  selects[theme + (width === 390 ? "compact" : "wide")][id];
              }
            }
            let index = 0;
            for (const n of flat(view)) {
              if (n.style.editor) {
                n.text = "";
                if (nums.length) n.joinNumber = index++;
                else n.editorIndex = index++;
              }
              if (
                inputMenu &&
                n.slot === "input-group-addon" &&
                n.text &&
                !n.children.length
              )
                n.editorIndex = 0;
              if (n.slot === "group-text" && n.tag === "label")
                n.editorIndex = 0;
              if (n.slot === "separator") {
                n.joinLine = true;
                n.style.overlays = [];
              }
            }
            if (index !== count) throw Error("editor mismatch");
            g.views.push(view);
          }
          if (count) await inputs.last().blur();
          await settle(page);
          // Center the trigger before opening. At x=0 the browser may
          // collision-flip an end-aligned menu and bake in the wrong side.
          // Leave side room for nested branches so compact viewports do not
          // turn the popup into a bottom-aligned fallback during measurement.
          if (!plans.get(id).nested)
            await main.evaluate((n) => (n.style.marginInline = "auto"));
          const buttons = main.locator(
            "button:not([data-slot=select-trigger]),a,[data-slot=context-menu-trigger]",
          );
          const base = targets(g.views[0]);
          if (base.length !== (await buttons.count()))
            throw Error("Button count");
          for (const [i, n] of base.entries()) {
            const button = buttons.nth(i);
            let hot = g.views[0];
            if (!n.disabled) {
              await button.hover();
              await settle(page);
              hot = await read(cap);
            }
            if (
              inputMenu &&
              (await button.getAttribute("aria-pressed")) === "false"
            ) {
              await button.click();
              await page.mouse.move(1, 750);
              await settle(page);
              const icon = button.locator("svg");
              const fill = await icon.evaluate((svg) => {
                const css = getComputedStyle(svg);
                if (css.fill === "none" || css.fill !== css.stroke)
                  throw Error("Expected solid toggle icon");
                const old = svg.getAttribute("fill");
                svg.setAttribute("fill", css.fill);
                return old;
              });
              const pressed = await read(cap);
              await attachIcons(root, pressed);
              const alt = targets(pressed)[i].children[0];
              if (
                (await button.getAttribute("aria-pressed")) !== "true" ||
                JSON.stringify(alt.runs) === JSON.stringify(n.children[0].runs)
              )
                throw Error("Unexpected toggle paint");
              for (const view of g.views) {
                const original = targets(view)[i].children[0];
                targets(view)[i].pressedIcon = {
                  ...original,
                  style: alt.style,
                  runs: alt.runs,
                };
              }
              await icon.evaluate(
                (svg, v) =>
                  v === null
                    ? svg.removeAttribute("fill")
                    : svg.setAttribute("fill", v),
                fill,
              );
              await button.click();
              if ((await button.getAttribute("aria-pressed")) !== "false")
                throw Error("Toggle did not reset");
            }
            const tip =
              n.slot === "tooltip-trigger"
                ? await readTip(page, id, inspect)
                : undefined;
            const menuTrigger =
              inputMenu &&
              (await button.getAttribute("aria-haspopup")) === "menu";
            for (const view of g.views) {
              const node = targets(view)[i];
              if (tip) node.tip = tip;
              if (menuTrigger) node.slot = "menu-trigger";
              node.joinButton = i;
              if (node.tag === "a")
                node.href = await button.getAttribute("href");
              node.hover =
                targets(hot)[i] === node
                  ? structuredClone(node)
                  : targets(hot)[i];
              lines(view).forEach((line, j) =>
                line.style.overlays.push(lines(hot)[j].style.before),
              );
            }
          }
          if (plans.get(id).shared) {
            g.popover = await sharedPopover(page, main, inspect, attachIcons);
            continue;
          }
          if (plans.get(id).popover) {
            g.popover = await joinedPopover(page, main, inspect, attachIcons);
            continue;
          }
          const trigger = main.locator(
            inputMenu
              ? "button[aria-haspopup=menu]"
              : "[data-slot=menu-trigger],[data-slot=context-menu-trigger]",
          );
          if (await trigger.count()) {
            const context = wide.slot === "context-menu-trigger";
            const anchor = await trigger.boundingBox();
            if (!plans.get(id).hover)
              await trigger.click({ button: context ? "right" : "left" });
            const menus = page.locator("[role=menu]");
            const panels = [];
            let parent;
            for (let level = 0; ; level++) {
              const popup = menus.nth(level);
              await popup.waitFor();
              await page.waitForFunction(
                () =>
                  !document.querySelector("[role=menu][data-starting-style]"),
              );
              await settle(page);
              const readPanel = async () => {
                const tree = prepare(await popup.evaluate(inspect));
                geometry(tree, tree, tree.bounds, tree.bounds);
                await attachIcons(popup, tree, "svg", true);
                return tree;
              };
              const panel = await readPanel();
              const rows = (n) =>
                flat(n).filter((c) =>
                  /^menuitem(checkbox|radio)?$/.test(c.role),
                );
              const items = rows(panel);
              const nodes = popup.locator("[role^=menuitem]");
              if (!items.length || items.length !== (await nodes.count()))
                throw Error("Unsupported menu roles");
              const align = await popup.getAttribute("data-align");
              const labels = items.map((n) =>
                flat(n)
                  .filter((c) => c.tag !== "kbd")
                  .map((c) => c.text)
                  .join("")
                  .trim(),
              );
              const checks = () =>
                nodes.evaluateAll((ns) =>
                  ns.map((n) => n.getAttribute("aria-checked") === "true"),
                );
              const selectable = items.map((n) => n.role !== "menuitem");
              const initial = selectable.some(Boolean)
                ? await checks()
                : undefined;
              const radios = items.map((n) => n.role === "menuitemradio");
              if ((await popup.locator("[data-slot$=radio-group]").count()) > 1)
                throw Error("Multiple radio groups");
              const disabled = items.map((n) => n.disabled);
              const branch = items.findIndex((n) =>
                n.slot.endsWith("-sub-trigger"),
              );
              if (
                items.filter((n) => n.slot.endsWith("-sub-trigger")).length > 1
              )
                throw Error("Multiple submenu branches");
              const hrefs = await nodes.evaluateAll((ns) =>
                ns.map((n) => n.getAttribute("href") ?? ""),
              );
              const spec = {
                hrefs: hrefs.some(Boolean) ? hrefs : undefined,
                labels,
                initial,
                radio: initial ? radios.every(Boolean) : undefined,
                radios: initial ? radios : undefined,
                selectable: initial ? selectable : undefined,
                disabled,
                align,
                context,
                gap: parent
                  ? 0
                  : panel.bounds[1] -
                    anchor.y -
                    anchor.height * (context ? 0.5 : 1),
                hover: !level && plans.get(id).hover ? hoverDelay : undefined,
              };
              if (inputMenu) {
                if (parent || !["start", "end"].includes(align))
                  throw Error("Unexpected input menu alignment");
                spec.offset = Math.round(
                  panel.bounds[0] -
                    anchor.x +
                    (align === "end" ? panel.bounds[2] - anchor.width : 0),
                );
              }
              if (parent) {
                const [x, y, w] = parent.bounds;
                spec.gap = Math.round(
                  (await popup.getAttribute("data-side")) === "inline-start"
                    ? x - panel.bounds[0] - panel.bounds[2]
                    : panel.bounds[0] - x - w,
                );
                spec.inset = panel.bounds[1] - y;
                if (
                  !["inline-start", "inline-end"].includes(
                    await popup.getAttribute("data-side"),
                  )
                )
                  throw Error("Submenu collision during capture");
              }
              if (branch >= 0) {
                const [x, y, w, h] = items[branch].bounds;
                panel.branch = {
                  index: branch,
                  x: x - panel.bounds[0],
                  y: y - panel.bounds[1],
                  width: w,
                  height: h,
                  delay: subDelay,
                };
              }
              panels.push({ panel, spec });
              for (const [i, n] of items.entries()) {
                n.joinItem = i;
                if (i === branch) continue;
                const item = nodes.nth(i);
                if (n.disabled) {
                  await page.keyboard.press("Home");
                  for (let k = 0; k < i; k++)
                    await page.keyboard.press("ArrowDown");
                } else await item.hover();
                await settle(page);
                n.hover = prepare(await item.evaluate(inspect));
                if (
                  !(await item.evaluate((n) =>
                    n.hasAttribute("data-highlighted"),
                  ))
                )
                  throw Error("Missing row highlight " + i);
              }
              if (initial) {
                const start = radios.findIndex((r, i) => r && initial[i]);
                for (const [i, n] of items.entries()) {
                  if (!selectable[i] || disabled[i]) continue;
                  const target =
                    radios[i] && initial[i]
                      ? radios.findIndex((r, k) => r && k !== i)
                      : i;
                  const before = await checks();
                  await nodes.nth(target).click();
                  await page.mouse.move(2, 1000);
                  await settle(page);
                  const actual = await checks();
                  if (
                    actual.length !== items.length ||
                    actual.some(
                      (v, k) =>
                        v !==
                        (radios[i] && radios[k]
                          ? k === target
                          : k === i
                            ? !initial[i]
                            : before[k]),
                    )
                  )
                    throw Error("Unexpected selection " + actual);
                  const alt = rows(await readPanel())[i];
                  if (
                    alt.bounds.some((v, j) => Math.abs(v - n.bounds[j]) > 0.01)
                  )
                    throw Error("Menu layout changed");
                  await nodes.nth(i).hover();
                  await settle(page);
                  alt.hover = prepare(await nodes.nth(i).evaluate(inspect));
                  if (alt.hover.style.bg[3] <= alt.style.bg[3])
                    throw Error("Missing alternate highlight");
                  alt.joinItem = i;
                  n.alternate = alt;
                  if (!radios[i]) {
                    await nodes.nth(i).click();
                    if ((await checks())[i] !== initial[i])
                      throw Error("Checkbox did not toggle back");
                  }
                }
                const change = selectable.findIndex(
                  (v, i) => v && !disabled[i] && i !== start,
                );
                await nodes.nth(change).click();
                await page.keyboard.press("Escape");
                await popup.waitFor({ state: "detached" });
                await trigger.click({ button: context ? "right" : "left" });
                await popup.waitFor();
                await settle(page);
                if (JSON.stringify(await checks()) !== JSON.stringify(initial))
                  throw Error("Menu persisted after remount");
              }
              if (branch < 0) {
                if (initial) await page.keyboard.press("Escape");
                else await nodes.last().click();
                await menus.first().waitFor({ state: "detached" });
                if (plans.get(id).dialog) {
                  if (items.length !== 1 || initial || level)
                    throw Error("Expected a single dialog action");
                  const dialog = page.locator("[data-slot=dialog-popup]");
                  await dialog.waitFor();
                  g.dialog = true;
                  await dialog.locator("[data-slot=dialog-close]").click();
                  await dialog.waitFor({ state: "detached" });
                }
                break;
              }
              const child = nodes.nth(branch);
              await child.hover();
              await menus.nth(level + 1).waitFor();
              await settle(page);
              parent = items[branch];
              parent.hover = prepare(await child.evaluate(inspect));
              if (
                !(await child.evaluate((n) =>
                  n.hasAttribute("data-popup-open"),
                ))
              )
                throw Error("Child did not open");
            }
            if (plans.get(id).drawer) g.drawer = true;
            g.menu = panels[0];
            g.menu.submenus = panels.slice(1);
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
  // Mobile uses the nested drawers instead. Keep identical style slots
  // in both modes for the desktop branch of the compiled component.
  for (const theme of ["dark", "light"])
    for (const [id, p] of plans)
      if (p.drawer) out[theme + "compact"][id] = out[theme + "wide"][id];
  writeFileSync("dist/joined.json", JSON.stringify(out));
  return out;
}

// Measure the complete group after each selection. Fit-content triggers and
// the text editor share the available width, including an intrinsic minimum.
async function pickerGroup(page, main, root, read, inspect, attachIcons) {
  const triggers = main.locator("[data-slot=select-trigger]");
  const input = main.locator("input[data-slot]");
  const buttons = main.locator("button:not([data-slot=select-trigger])");
  const list = page.locator("[data-slot=select-list]:visible");
  const views = [],
    pickers = [],
    initial = [];
  const group = { views, pickers, initial };
  if ((await input.count()) !== 1) throw Error("Expected one joined input");
  await main.evaluate((n) => {
    n.style.marginTop = "300px";
    n.style.width = "340px";
  });
  const number = main.locator("input[type=number]");
  if (await number.count()) {
    const spec = await number.evaluate((n) => ({
      initial: Number(n.value),
      step: Number(n.step),
      currency: false,
      disabled: n.disabled,
    }));
    for (const [key, modifier] of [
      ["small", "Alt"],
      ["large", "Shift"],
    ]) {
      await input.fill("0");
      await input.press(modifier + "+ArrowUp");
      await settle(page);
      spec[key] = Number(await input.inputValue());
    }
    await input.fill(String(spec.initial));
    await input.blur();
    await settle(page);
    group.numbers = [spec];
    group.timing = defaults();
  }
  const open = async (i) => {
    await triggers.nth(i).evaluate((n) => n.click());
    await list.waitFor();
    await settle(page);
  };
  const choose = async (j) => {
    await list
      .locator("[role=option]")
      .nth(j)
      .evaluate((n) => n.click());
    await settle(page);
    await list.waitFor({ state: "hidden" });
    // Base UI returns keyboard focus to the trigger after selection.
    // Measure the resting border before capturing input focus separately.
    await page.evaluate(() => document.activeElement.blur());
    await settle(page);
  };
  const part = async (el) => {
    const tree = prepare(await el.evaluate(inspect));
    await attachIcons(el, tree, "svg:visible");
    for (const n of flat(tree))
      if (
        n.text &&
        ["left", "start"].includes(n.style.textAlign) &&
        n.style.justify !== "center"
      )
        n.style.inlineText = true;
    return tree;
  };
  for (let i = 0; i < (await triggers.count()); i++) {
    const variants = [];
    await open(i);
    const options = list.locator("[role=option]");
    const count = await options.count();
    const start = await options.evaluateAll((ns) =>
      ns.findIndex((n) => n.getAttribute("aria-selected") === "true"),
    );
    if (start < 0) throw Error("No default selection");
    initial.push(start);
    for (let j = 0; j < count; j++) {
      await choose(j);
      const base = await part(triggers.nth(i));
      geometry(base, base, base.bounds, base.bounds);
      await open(i);
      const g = { base, values: [], rows: [], decor: [], pickerIndex: i };
      await measureOptions(
        g,
        base,
        list,
        part,
        page.locator("[data-slot=select-positioner]:visible"),
      );
      if (g.initial[0] !== j || !g.mark?.children[0]?.runs)
        throw Error("Option selection mismatch " + i + "/" + j);
      variants.push(g);
    }
    await choose(start);
    pickers.push(variants);
  }
  const current = initial.slice();
  const total = pickers.reduce((n, rows) => n * rows.length, 1);
  for (let index = 0; index < total; index++) {
    await page.mouse.move(2, 900);
    await input.blur();
    await read(340);
    let key = index;
    for (const [i, rows] of pickers.entries()) {
      const choice = key % rows.length;
      key = Math.floor(key / rows.length);
      if (current[i] !== choice) {
        await open(i);
        await choose(choice);
        current[i] = choice;
      }
    }
    await input.blur();
    await settle(page);
    const cap = (await read(1024)).bounds[2],
      min = (await read(1)).bounds[2];
    group.cap ??= cap;
    if (!(cap > min)) throw Error("No flexible input width");
    const warm = [];
    for (let j = 0; j < (await buttons.count()); j++) {
      await read(Math.min(cap, 340));
      await buttons.nth(j).hover();
      await settle(page);
      warm.push(await read(Math.min(cap, 340)));
    }
    await page.mouse.move(2, 900);
    for (const focused of [false, true]) {
      if (focused) await input.focus();
      await settle(page);
      const other = await read(min),
        view = await read(cap);
      geometry(view, other, [0, 0, cap, 800], [0, 0, min, 800]);
      await attachIcons(root, view, "svg:visible");
      view.capWidth = cap;
      view.minWidth = min;
      let trigger = 0;
      for (const n of flat(view)) {
        if (n.slot === "select-trigger") {
          n.pickerIndex = trigger;
          const expected = pickers[trigger][current[trigger]].base;
          if (Math.abs(expected.bounds[2] - n.bounds[2]) > 0.1)
            throw Error("Unexpected trigger width");
          trigger++;
        }
        if (n.style.editor) {
          n.text = "";
          if (group.numbers) n.joinNumber = 0;
          else n.editorIndex = 0;
        }
        if (n.slot === "separator") {
          n.joinLine = true;
          n.style.overlays = [];
        }
      }
      for (const [j, n] of targets(view).entries()) {
        n.joinButton = j;
        n.hover = targets(warm[j])[j];
        lines(view).forEach((line, k) =>
          line.style.overlays.push(lines(warm[j])[k].style.before),
        );
      }
      views.push(view);
    }
  }
  await main.evaluate((n) => (n.style.marginTop = ""));
  return group;
}
