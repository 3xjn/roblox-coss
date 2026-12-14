import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { defaults } from "./numbers.mjs";

// Reject custom event handlers until their behavior can be lowered.
function plan(id) {
  if (!/^p-(group|menu|context-menu)-\d+$/.test(id)) return;
  const source = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const ast = ts.createSourceFile(
    id + ".tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  let hover = false,
    nested = false;
  const unsupported = ts.forEachChild(ast, function visit(node) {
    if (ts.isCallExpression(node)) return true;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast);
      if (tag === "MenuSubTrigger") nested = true;
      if (
        !/^(div|Group(Text|Separator)?|Input|Label|NumberField(Input|Group)?|Button|\w+Icon|(Context)?Menu(Trigger|Popup|Item|Group|GroupLabel|Separator|Shortcut|CheckboxItem|RadioGroup|RadioItem|Sub|SubTrigger|SubPopup)?)$/.test(
          tag,
        )
      )
        return true;
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || /^on[A-Z]/.test(attr.name.getText(ast)))
          return true;
        if (attr.name.getText(ast) === "openOnHover") hover = true;
      }
    }
    return ts.forEachChild(node, visit);
  });
  if (!unsupported) return { hover, nested };
}
const flat = (n) => [n, ...n.children.flatMap(flat)];
const targets = (n) =>
  flat(n).filter(
    (c) => c.tag === "button" || c.slot === "context-menu-trigger",
  );
const lines = (n) => flat(n).filter((c) => c.slot === "separator");
function prepare(n, opacity = 1) {
  // A synthetic text fragment already shares its parent's opacity.
  n.style.opacity = n.tag === "#text" ? opacity : n.style.opacity * opacity;
  n.children = n.children.filter((c) => c.tag !== "input" || c.bounds[2] > 1);
  if (n.style.sides.some((side) => side !== n.style.sides[0])) n.partial = true;
  if (
    [
      "menu-sub-trigger",
      "context-menu-sub-trigger",
      "menu-label",
      "context-menu-label",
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
      const main = page.locator("main"),
        root = page.locator("main > *"),
        inputs = main.locator("input:not([type=number])");
      const read = async (w) => {
        await main.evaluate((n, w) => (n.style.width = w + "px"), w);
        return prepare(await root.evaluate(inspect));
      };
      for (const id of ids)
        try {
          await main.evaluate((n) => (n.style.marginInline = ""));
          await page.mouse.move(2, 740);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const wide = await read(1024);
          const row = flat(wide).find((n) => n.slot === "group");
          const cap = (row ?? wide).bounds[2];
          const g = (result[id] = { views: [], cap });
          const count = await inputs.count();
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
            const min = Math.min(180, cap);
            const other = await read(min),
              view = await read(cap);
            geometry(view, other, [0, 0, cap, 800], [0, 0, min, 800]);
            await attachIcons(root, view);
            let index = 0;
            for (const n of flat(view)) {
              if (n.style.editor) {
                n.text = "";
                if (nums.length) n.joinNumber = index++;
                else n.editorIndex = index++;
              }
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
            "button,[data-slot=context-menu-trigger]",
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
            for (const view of g.views) {
              const node = targets(view)[i];
              node.joinButton = i;
              node.hover =
                targets(hot)[i] === node
                  ? structuredClone(node)
                  : targets(hot)[i];
              lines(view).forEach((line, j) =>
                line.style.overlays.push(lines(hot)[j].style.before),
              );
            }
          }
          const trigger = main.locator(
            "[data-slot=menu-trigger],[data-slot=context-menu-trigger]",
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
              const spec = {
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
  writeFileSync("dist/joined.json", JSON.stringify(out));
  return out;
}
