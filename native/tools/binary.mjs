import { captureSubmit } from "./radios.mjs";
import { wrapsField } from "./registry.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

const selector =
  '[data-slot="toggle"],[data-slot="switch"],[data-slot="checkbox"]';

// Container width can vary independently of the theme's viewport. Discover
// breakpoints from line breaks and intrinsic widths, then fit each interval.
function intervals(root) {
  const main = root.parentElement;
  const text = [...root.querySelectorAll("p,label")].filter(
    (n) => !n.children.length,
  );
  if (!text.length) return [[256, 1024]];
  text.forEach((el) => (el.dataset.measureLines = ""));
  const memo = new Map();
  function signature(w) {
    if (memo.has(w)) return memo.get(w);
    main.style.width = w + "px";
    const snapshot = text.map((el) => {
      const range = document.createRange(),
        lines = [];
      let previous;
      for (const word of el.textContent.matchAll(/\S+/g)) {
        range.setStart(el.firstChild, word.index);
        range.setEnd(el.firstChild, word.index + word[0].length);
        const y = range.getBoundingClientRect().top;
        if (previous !== y) lines.push(word.index);
        previous = y;
      }
      return [lines, el.offsetWidth];
    });
    main.style.width = w + 1 + "px";
    const key = JSON.stringify(
      snapshot.map(([lines, x], i) => [
        lines,
        text[i].offsetWidth === x ? x : "fill",
      ]),
    );
    memo.set(w, key);
    return key;
  }
  const starts = [180];
  function walk(a, b) {
    if (signature(a) === signature(b)) return;
    if (a + 1 === b) {
      starts.push(b);
      return;
    }
    const mid = Math.floor((a + b) / 2);
    walk(a, mid);
    walk(mid, b);
  }
  walk(180, 1024);
  main.style.width = "";
  return starts.map((a, i) => [a, (starts[i + 1] ?? 1025) - 1]);
}

function prepare(node, opacity = 1) {
  node.style.opacity *= opacity;
  if (node.tag === "input") return node;
  if (node.slot === "switch")
    node.style.radius = Math.min(node.style.radius, node.style.height / 2);
  if (node.tag === "p" || node.tag === "label" || node.tag === "#text")
    node.style.inlineText = true;
  node.children = node.children.filter((n) => n.tag !== "input");
  node.children.forEach((c) => prepare(c, node.style.opacity));
  return node;
}
function findControls(node) {
  return ["toggle", "switch", "checkbox"].includes(node.slot)
    ? [node]
    : node.children.flatMap(findControls);
}

export async function captureBinary(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      wrapsField(inventory, id, "switch") ||
      wrapsField(inventory, id, "checkbox") ||
      (/^p-(toggle|switch|checkbox)-\d+$/.test(id) &&
        inventory.examples[id].components.every((c) =>
          [
            "toggle",
            "switch",
            "checkbox",
            "label",
            "field",
            "form",
            "button",
          ].includes(c),
        )),
  );
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
 `,
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(3000);
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const root = page.locator("main > :not(input)").first();
      const controls = page.locator(selector);
      const clear = () => page.mouse.move(width - 1, 790);
      const resize = (w) =>
        page.evaluate(
          (w) =>
            (document.querySelector("main").style.width = w ? w + "px" : ""),
          w,
        );
      for (const id of ids) {
        try {
          await clear();
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const ranges = await root.evaluate(intervals);
          const info = await controls.evaluateAll((nodes) =>
            nodes.map((n) => ({
              checked: n.matches("[aria-checked=true],[aria-pressed=true]"),
              disabled: n.matches(
                ":disabled,[aria-disabled=true],[data-disabled]",
              ),
            })),
          );
          if (!info.length) throw Error("No controls");
          const multi = info.length > 1;
          if (multi && info.some((t) => t.disabled))
            throw Error("Mixed disabled controls");
          const states = [];
          for (let state = 0; state < (info[0].disabled ? 1 : 2); state++) {
            await clear();
            await settle(page);
            const layouts = [];
            for (const [a, b] of ranges) {
              await resize(b);
              const view = prepare(await root.evaluate(inspect));
              await attachIcons(root, view);
              await resize(a);
              const other = prepare(await root.evaluate(inspect));
              geometry(view, other, [0, 0, b, 800], [0, 0, a, 800]);
              if (view.tag === "form") {
                const action = view.children.find((n) => n.tag === "button");
                if (!action) throw Error("Expected a submit button");
                await captureSubmit(
                  page,
                  root,
                  view,
                  inspect,
                  attachIcons,
                  action,
                );
                view.unsupported.push(
                  "native form result and sub-256px label wrapping",
                  ...action.submit.busy.unsupported,
                );
                await clear();
                await settle(page);
              }
              layouts.push(view);
            }
            await resize(0);
            const hover = [],
              press = [];
            for (let i = 0; i < info.length; i++) {
              const control = controls.nth(i);
              const rect = await control.boundingBox();
              await page.mouse.move(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2,
              );
              await settle(page);
              const hot = prepare(await root.evaluate(inspect));
              hover.push(multi ? findControls(hot)[i] : hot);
              await page.mouse.down();
              await settle(page);
              const active = prepare(await root.evaluate(inspect));
              press.push(multi ? findControls(active)[i] : active);
              await page.mouse.up();
              await settle(page);
              const checked = await control.evaluate((n) =>
                n.matches("[aria-checked=true],[aria-pressed=true]"),
              );
              if (
                checked !==
                (info[i].checked !== (!info[i].disabled && state === 0))
              )
                throw Error("Toggle did not follow click " + i);
            }
            for (const [index, layout] of layouts.entries()) {
              layout.style.minContainer = ranges[index][0];
              if (!multi) layout.y = 0;
              for (const [j, control] of findControls(layout).entries()) {
                if (control.slot !== "switch") continue;
                const thumb = control.children[0],
                  pressed = findControls(press[j])[0];
                const t = pressed.children[0];
                thumb.style.press = {
                  x: t.bounds[0] - pressed.bounds[0],
                  width: t.bounds[2],
                  duration: t.style.durations[2],
                  delay: t.style.delays[2],
                };
              }
            }
            states.push({ layouts, hover, press });
          }
          if (multi) {
            if (
              ranges.length !== 1 ||
              states.some((s) => s.layouts[0].children.length !== info.length)
            )
              throw Error("Unsupported compound control");
          }
          rows[id] = { states, info, widths: ranges.map(([a]) => a) };
        } catch (e) {
          throw Error(id + ": " + e.stack);
        }
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/binary.json", JSON.stringify(result));
  writeBinaryProbe(result);
  return result;
}

export function writeBinaryProbe(result) {
  const cases = {};
  const paint = (n) => ({
    color: n.style.bg,
    fade: 1 - (n.style.bg[3] * n.style.opacity) / 255,
  });
  for (const [mode, groups] of Object.entries(result)) {
    const width = mode.endsWith("wide") ? 1024 : 390;
    const rows = (cases[mode] = {});
    for (const [name, { states, info, widths }] of Object.entries(groups)) {
      const index = Math.max(
        0,
        widths.findLastIndex((x) => x <= width),
      );
      const slot = findControls(states[0].layouts[index])[0].slot;
      const views = states.map((s) => {
        const root = s.layouts[index];
        return findControls(root).map((n) => ({
          ...paint(n),
          bounds: [
            n.bounds[0],
            n.bounds[1] - root.bounds[1],
            ...n.bounds.slice(2),
          ],
          mark: n.children.length > 0,
          x: n.children[0]?.bounds[0] - n.bounds[0],
        }));
      });
      const resize =
        widths.length > 1
          ? states[0].layouts.map((layout) => ({
              w: layout.bounds[2],
              h: layout.bounds[3],
              text: layout.children
                .find((n) => n.slot === "div")
                .children.at(-1).text,
              x: findControls(layout)[0].bounds[0],
              y: findControls(layout)[0].bounds[1],
            }))
          : [];
      rows[name] = {
        resize,
        slot,
        views,
        info,
        hover: states[0].hover.map((n) => paint(findControls(n)[0])),
        press: states[0].press.map(
          (n) => findControls(n)[0].children[0]?.bounds[2],
        ),
      };
    }
  }
  writeFileSync(
    "dist/binary.luau",
    readFileSync("tests/binary.luau", "utf8").replace(
      "-- REFERENCE",
      () =>
        "local cases=game:GetService('HttpService'):JSONDecode([=[" +
        JSON.stringify(cases) +
        "]=])",
    ),
  );
}
