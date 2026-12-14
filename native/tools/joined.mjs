import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { defaults } from "./numbers.mjs";

// Reject custom event handlers and nested popups until their behavior can be lowered.
function plan(id) {
  if (!/^p-(group|menu|context-menu)-\d+$/.test(id)) return;
  const source = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const ast = ts.createSourceFile(
    id + ".tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  let hover = false;
  const unsupported = ts.forEachChild(ast, function visit(node) {
    if (ts.isCallExpression(node)) return true;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(ast);
      if (
        !/^(div|Group(Text|Separator)?|Input|Label|NumberField(Input|Group)?|Button|\w+Icon|(Context)?Menu(Trigger|Popup|Item|Group|GroupLabel|Separator|Shortcut|CheckboxItem|RadioGroup|RadioItem)?)$/.test(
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
  if (!unsupported) return { hover };
}
const flat = (n) => [n, ...n.children.flatMap(flat)];
const targets = (n) =>
  flat(n).filter(
    (c) => c.tag === "button" || c.slot === "context-menu-trigger",
  );
const lines = (n) => flat(n).filter((c) => c.slot === "separator");
function prepare(n, opacity = 1) {
  n.style.opacity *= opacity;
  n.children = n.children.filter((c) => c.tag !== "input" || c.bounds[2] > 1);
  if (n.style.sides.some((side) => side !== n.style.sides[0])) n.partial = true;
  if (
    [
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
  const out = {};
  async function mode(theme, width) {
    const result = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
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
            const popup = page.locator("[role=menu]");
            await popup.waitFor();
            await page.waitForFunction(
              () => !document.querySelector("[role=menu][data-starting-style]"),
            );
            await settle(page);
            const panel = prepare(await popup.evaluate(inspect));
            geometry(panel, panel, panel.bounds, panel.bounds);
            await attachIcons(popup, panel, "svg", true);
            const align = await popup.getAttribute("data-align");
            const gap =
              panel.bounds[1] - anchor.y - anchor.height * (context ? 0.5 : 1);
            const rows = (n) =>
              flat(n).filter((c) => /^menuitem(checkbox|radio)?$/.test(c.role));
            const items = rows(panel);
            const nodes = popup.locator("[role^=menuitem]");
            const role = items[0]?.role;
            if (items.some((n) => n.role !== role))
              throw Error("Mixed menu requires selection groups");
            const selection = role !== "menuitem";
            const checks = () =>
              nodes.evaluateAll((ns) =>
                ns.map((n) => n.getAttribute("aria-checked") === "true"),
              );
            const initial = selection ? await checks() : undefined;
            const radio = role === "menuitemradio";
            if (!items.length || items.length !== (await nodes.count()))
              throw Error("Unsupported menu roles");
            const labels = [];
            for (const [i, n] of items.entries()) {
              const item = nodes.nth(i);
              await item.hover();
              await settle(page);
              n.joinItem = i;
              n.hover = await item.evaluate(inspect);
              labels.push(
                flat(n)
                  .filter((c) => c.tag !== "kbd")
                  .map((c) => c.text)
                  .join("")
                  .trim(),
              );
              if (
                !(await item.evaluate((n) =>
                  n.hasAttribute("data-highlighted"),
                ))
              )
                throw Error("Missing row highlight");
            }
            if (selection) {
              // Capture the opposite state of each row independently, including
              // indicator insertion/removal. Check the browser's group semantics.
              for (const [i, n] of items.entries()) {
                const target = radio && initial[i] ? (i + 1) % items.length : i;
                await nodes.nth(target).click();
                await page.mouse.move(2, 740);
                await settle(page);
                const actual = await checks();
                if (
                  actual.length !== items.length ||
                  actual.some(
                    (value, k) =>
                      value !==
                      (radio
                        ? k === target
                        : k === i
                          ? !initial[i]
                          : initial[k]),
                  )
                )
                  throw Error("Unexpected selection " + actual);
                const updated = prepare(await popup.evaluate(inspect));
                geometry(updated, updated, updated.bounds, updated.bounds);
                await attachIcons(popup, updated);
                const alt = rows(updated)[i];
                if (alt.bounds.some((v, j) => Math.abs(v - n.bounds[j]) > 0.01))
                  throw Error("Menu layout changed");
                await nodes.nth(i).hover();
                await settle(page);
                alt.hover = await nodes.nth(i).evaluate(inspect);
                if (alt.hover.style.bg[3] <= alt.style.bg[3])
                  throw Error("Missing alternate highlight");
                alt.joinItem = i;
                n.alternate = alt;
                if (!radio) {
                  await nodes.nth(i).click();
                  if ((await checks())[i] !== initial[i])
                    throw Error("Checkbox did not toggle back");
                }
              }
              // Leave one value changed before dismissing to test remount.
              await nodes
                .nth(radio ? (initial.indexOf(true) + 1) % items.length : 0)
                .click();
              await page.keyboard.press("Escape");
              await popup.waitFor({ state: "detached" });
              await trigger.click({ button: context ? "right" : "left" });
              await popup.waitFor();
              if (JSON.stringify(await checks()) !== JSON.stringify(initial))
                throw Error("Menu persisted after remount");
            }
            g.menu = {
              panel,
              spec: {
                labels,
                initial,
                radio: selection ? radio : undefined,
                gap,
                context,
                align,
                hover: plans.get(id).hover ? hoverDelay : undefined,
              },
            };
            if (selection) await page.keyboard.press("Escape");
            else await nodes.last().click();
            await popup.waitFor({ state: "detached" });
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
