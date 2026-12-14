import { wrapsField } from "./registry.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { captureSubmit } from "./radios.mjs";
function flat(n) {
  return [n, ...n.children.flatMap(flat)];
}
function clean(n, alpha = 1) {
  n.style.opacity *= alpha;
  if (n.text && n.style.textAlign === "start" && n.slot === "fieldset-legend")
    n.style.inlineText = true;
  n.children = n.children.filter(
    (c) =>
      !(
        c.tag === "input" &&
        c.slot === "input" &&
        c.bounds[2] === 1 &&
        c.bounds[3] === 1
      ),
  );
  if (n.slot === "slider-thumb") n.children = [];
  if (n.tag === "label") n.passive = true;
  n.children.forEach((c) => clean(c, n.style.opacity));
  return n;
}
async function dynamic(root) {
  const inputs = [...root.querySelectorAll("input[type=range]")];
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set;
  const set = async (i, v) => {
    setter.call(inputs[i], String(v));
    inputs[i].dispatchEvent(new Event("input", { bubbles: true }));
    await Promise.resolve();
    if (+inputs[i].value !== v) throw Error("Range rejected " + v);
  };
  const min = +inputs[0].min,
    max = +inputs[0].max,
    step = +inputs[0].step;
  const bars = [...root.querySelectorAll("[data-selected]")];
  if (bars.length) {
    const button = root.querySelector("button");
    const count = () => +button.textContent.match(/\d+/)[0];
    await set(0, min);
    await set(1, max);
    const template = button.textContent.split(String(count()));
    const total = count(),
      cumulative = [0],
      ranges = bars.map(() => [max, min]);
    for (let v = min; v <= max; v++) {
      await set(0, v);
      cumulative.push(total - count());
      bars.forEach((b, i) => {
        if (b.dataset.selected === "true") ranges[i][1] = v;
      });
    }
    cumulative.shift();
    cumulative.push(total);
    await set(0, min);
    for (let v = max; v >= min; v--) {
      await set(1, v);
      bars.forEach((b, i) => {
        if (b.dataset.selected === "true") ranges[i][0] = v;
      });
    }
    if (!ranges.every(([a, b]) => a <= b))
      throw Error("Missing histogram intervals");
    return { ranges, cumulative, template };
  }
  if (
    !root.textContent.trim() ||
    root.querySelector("[data-slot=number-field-input]")
  )
    return;
  const leaves = [...root.querySelectorAll("*")].filter(
    (n) => n.children.length === 0 && n.textContent.trim(),
  );
  const before = leaves.map((n) => n.textContent);
  const initial = inputs.map((n) => +n.value);
  if (inputs.length > 2) return;
  if (inputs.length === 2) await set(1, max);
  await set(0, initial[0] === min ? min + step : min);
  const changed = leaves.find((n, i) => n.textContent !== before[i]);
  if (!changed) return;
  const series = [];
  for (let i = 0; i < inputs.length; i++) {
    if (i) await set(0, min);
    const row = [];
    for (let v = min; v <= max; v += step) {
      await set(i, v);
      row.push(changed.textContent);
    }
    series.push(row);
  }
  if (series.length === 2) {
    const [left, right] = series;
    const first = left[0];
    let split = 0;
    while (
      split < first.length &&
      right.every((s) => s[split] === first[split])
    )
      split++;
    if (!split || split === first.length) throw Error("Non-separable label");
    const tail = first.slice(split);
    if (!left.every((s) => s.endsWith(tail)))
      throw Error("Unexpected label suffix");
    series[0] = left.map((s) => s.slice(0, -tail.length));
    series[1] = right.map((s) => s.slice(split));
  }
  if (
    series.map((s, i) => s[(initial[i] - min) / step]).join("") !==
    before[leaves.indexOf(changed)]
  )
    throw Error("Output sampling mismatch");
  return { text: before[leaves.indexOf(changed)], series };
}
export async function captureSliders(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const names = Object.keys(inventory.examples)
    .filter(
      (n) => wrapsField(inventory, n, "slider") || /^p-slider-\d+$/.test(n),
    )
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const { code, css } = await browserBundle(
    names,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));let sequence=0;
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={++sequence}/>))};`,
  );
  const result = {};
  async function mode(theme, width) {
    const examples = (result[theme + (width === 390 ? "compact" : "wide")] =
      {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(4000);
    try {
      const layoutWidth = width === 390 ? 330 : 540;
      await page.setContent(
        documentHTML(
          theme,
          faces,
          css + "main{margin:24px;width:" + layoutWidth + "px}",
        ),
      );
      await page.addScriptTag({ content: code });
      const root = page.locator("main>:first-child");
      const controls = page.locator("[data-slot=slider-control]");
      const get = async () => clean(await root.evaluate(inspect));
      for (const name of names)
        try {
          const show = async () => {
            await page.mouse.move(1, 720);
            await page.evaluate(async (id) => {
              window.show(id);
              await document.fonts.ready;
            }, name);
            await settle(page);
          };
          await show();
          const view = await get();
          await attachIcons(root, view);
          const otherWidth = layoutWidth === 330 ? 570 : 340;
          await page
            .locator("main")
            .evaluate((n, w) => (n.style.width = w + "px"), otherWidth);
          await settle(page);
          const other = await get();
          geometry(
            view,
            other,
            [24, 24, layoutWidth, 800],
            [24, 24, otherWidth, 800],
          );
          await page.locator("main").evaluate((n) => (n.style.width = ""));
          await settle(page);
          const nodes = flat(view),
            tracks = nodes.filter((n) => n.slot === "slider-control");
          const specs = [];
          for (const [index, node] of tracks.entries()) {
            const host = controls.nth(index);
            const spec = await host.evaluate((n) => {
              const inputs = [...n.querySelectorAll("input[type=range]")],
                first = inputs[0];
              return {
                min: +first.min,
                max: +first.max,
                step: +first.step,
                disabled: first.disabled,
                vertical: n.dataset.orientation === "vertical",
                initial: inputs.map((c) => +c.value),
              };
            });
            node.trackIndex = index;
            const track = node.children[0],
              thumb = track.children.find((c) => c.slot === "slider-thumb"),
              indicator = track.children.find(
                (c) => c.slot === "slider-indicator",
              );
            const axis = spec.vertical ? 1 : 0,
              side = axis + 2;
            const inset = thumb.bounds[side] / 2;
            const travel = track.bounds[side] - 2 * inset;
            const position = (v) =>
              inset + ((v - spec.min) / (spec.max - spec.min)) * travel;
            const [x, y, w, h] = track.bounds;
            const actual = spec.vertical
              ? y + h - indicator.bounds[1] - indicator.bounds[3]
              : indicator.bounds[0] - x;
            const from =
              spec.initial.length > 1 ? position(spec.initial[0]) : 0;
            if (
              Math.abs(
                indicator.bounds[side] - position(spec.initial.at(-1)) + from,
              ) > 0.1
            )
              throw Error("Unexpected range length");
            const offset = Math.round(actual - from);
            const points = track.children.filter(
              (n) => n.slot === "slider-thumb",
            );
            if (
              points.length !== spec.initial.length ||
              !points.every(
                (t, i) =>
                  Math.abs(
                    (spec.vertical ? y + h - t.bounds[1] : t.bounds[0] - x) -
                      position(spec.initial[i]) +
                      (spec.vertical ? -inset : inset),
                  ) < 0.1,
              )
            )
              throw Error("Non-edge thumb");
            spec.collision = "push";
            const svg = host.locator("[data-slot=slider-thumb]").first();
            const first = points[0].bounds;
            const cx = first[0] + first[2] / 2,
              cy = first[1] + first[3] / 2;
            await page.mouse.move(cx, cy);
            await page.mouse.down();
            await settle(page);
            const drag = await svg.evaluate(inspect);
            thumb.style.dragScale = drag.style.scale;
            await page.mouse.move(
              spec.vertical ? cx : x + w - 1,
              spec.vertical ? y + 1 : cy,
            );
            await settle(page);
            const end = await host
              .locator("input")
              .evaluateAll((ns) => ns.map((n) => +n.value));
            await page.mouse.up();
            if (spec.disabled) {
              if (end.join() !== spec.initial.join())
                throw Error("Disabled slider changed");
            } else if (end.at(-1) !== spec.max) spec.collision = "none";
            else if (end[0] !== spec.max) spec.collision = "swap";
            if (!spec.disabled) {
              await page.keyboard.press("Tab");
              await host.locator("input").first().focus();
              await settle(page);
              const focus = (await svg.evaluate(inspect)).style;
              if (focus.ring)
                thumb.style.keyRing = { ...focus.ring, offset: 0 };
            }
            spec.offset = offset;
            node.end = end;
            specs.push(spec);
            await show();
          }
          const fields = nodes.filter((n) => n.slot === "number-field-input");
          const bindings = specs.flatMap((s, i) =>
            s.initial.map((v, j) => [i, j, v]),
          );
          if (fields.length && fields.length !== bindings.length)
            throw Error("Unknown number field relation");
          fields.forEach((f, j) => {
            const [i, k, v] = bindings[j];
            if (Number(f.style.editor.value) !== v)
              throw Error("Number field value mismatch");
            f.number = [i, k];
          });
          if (view.tag === "form") {
            await captureSubmit(page, root, view, inspect, attachIcons);
            const button = nodes.find((n) => n.submit);
            const values = specs[0].initial;
            const [prefix, sep, suffix] = button.submit.result.split(
              new RegExp(values.join("|")),
            );
            if (suffix !== "" || !sep) throw Error("Unknown form output");
            button.volume = [prefix, sep];
            const spinner = button.submit.busy.children.find(
              (n) => n.tag === "svg",
            );
            spinner.x = [0.5, -spinner.bounds[2] / 2];
            await show();
          }
          const actions = nodes.filter((n) => n.tag === "button" && !n.submit);
          for (const [i, n] of actions.entries()) {
            const button = root.locator("button").nth(i);
            await button.hover();
            await settle(page);
            n.hover = await button.evaluate(inspect);
            await button.click();
            await settle(page);
            const values = await root
              .locator("input[type=range]")
              .evaluateAll((ns) => ns.map((n) => +n.value));
            const diff = values.map((v, j) => v - bindings[j][2]);
            if (diff.length === 1 && Math.abs(diff[0]) === specs[0].step)
              n.action = { delta: diff[0] };
            else if (diff.some((d) => d !== 0)) n.action = { reset: values };
            else n.action = {};
            await show();
          }
          const output = await root.evaluate(dynamic);
          if (output?.text) {
            const match = nodes.filter((n) => n.text === output.text);
            if (match.length !== 1)
              throw Error("Unknown readout " + output.text);
            match[0].readout = output.series;
          }
          if (output?.ranges) {
            const bars = nodes.filter(
              (n) =>
                n.tag === "span" && n.style.height <= 48 && n.style.bg[3] > 0,
            );
            if (bars.length !== output.ranges.length)
              throw Error("Unknown chart bars " + bars.length);
            const active = bars.reduce((a, b) =>
              a.style.bg[3] > b.style.bg[3] ? a : b,
            );
            const inactive = bars.reduce((a, b) =>
              a.style.bg[3] < b.style.bg[3] ? a : b,
            );
            const activeColor = active.style.bg;
            bars.forEach((bar, i) => {
              bar.interval = output.ranges[i];
              bar.style.bg = inactive.style.bg;
              bar.hover = { style: { ...bar.style, bg: activeColor } };
            });
            specs[0].counts = output.cumulative;
            actions[0].action.template = output.template;
          }
          examples[name] = { view, specs };
        } catch (e) {
          throw Error(name + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/sliders.json", JSON.stringify(result));
  writeSliderProbe(result);
  return result;
}
export function writeSliderProbe(result) {
  const expected = {};
  for (const [mode, groups] of Object.entries(result)) {
    const cases = (expected[mode] = {});
    for (const [id, { specs, view }] of Object.entries(groups)) {
      const tracks = flat(view).filter((n) => n.trackIndex !== undefined);
      cases[id] = specs.map(({ min, max, initial, vertical }, i) => ({
        min,
        max,
        initial,
        vertical,
        after: tracks[i].end,
      }));
    }
  }
  writeFileSync(
    "dist/sliders.luau",
    readFileSync("tests/sliders.luau", "utf8").replace(
      "-- EXPECTED",
      'local expected=game:GetService("HttpService"):JSONDecode([=[' +
        JSON.stringify(expected) +
        "]=])",
    ),
  );
}
