import { wrapsField } from "./registry.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { svgLayers } from "./svg-layers.mjs";
import { geometry, settle } from "./tabs.mjs";

function all(n) {
  return [n, ...n.children.flatMap(all)];
}
const choices = (n) => all(n).filter((x) => x.role === "radio");
function normalize(n, opacity = 1) {
  n.style.opacity *= opacity;
  if (n.tag === "p" && ["left", "start"].includes(n.style.textAlign))
    n.style.inlineText = true;
  n.children = n.children.filter((c) => c.tag !== "input");
  for (const child of n.children) normalize(child, n.style.opacity);
  if (n.slot === "radio-indicator") {
    const { width, height, bg, radius } = n.style.dot;
    if (!(width > 0 && height > 0 && radius > 0))
      throw Error("Unexpected radio mark");
    const [x, y, w, h] = n.bounds;
    n.children.push({
      slot: "Dot",
      tag: "::before",
      text: "",
      children: [],
      unsupported: [],
      bounds: [x + (w - width) / 2, y + (h - height) / 2, width, height],
      style: { ...n.style, width, height, bg, radius },
    });
    n.unsupported = n.unsupported.filter((s) => s !== "::before");
  }
  return n;
}
// Run the example's own submit handler with each selected value. Keep its
// exact delay and result string. Stop only the spinner clock for measurement.
export async function captureSubmit(
  page,
  root,
  view,
  inspect,
  attachIcons,
  action = all(view).find((n) => n.tag === "button"),
) {
  const button = root.locator("button[type=submit]");
  await button.hover();
  await settle(page);
  action.hover = await button.evaluate(inspect);
  const delays = await root.evaluate(async (form) => {
    const timer = window.setTimeout,
      delays = [];
    window.alert = (message) => (window.submitted = message);
    window.submitted = undefined;
    window.setTimeout = (handler, ms, ...args) => {
      delays.push(ms);
      return timer(handler, ms, ...args);
    };
    try {
      form.requestSubmit();
      // Some examples await validation before scheduling the loading delay.
      await Promise.resolve();
    } finally {
      window.setTimeout = timer;
    }
    return delays;
  });
  if (delays.length !== 1 || delays[0] <= 0)
    throw Error("Expected one submit delay");
  const icon = button.locator("svg");
  await icon.waitFor();
  const period = await icon.evaluate((n) => {
    const [spin] = n.getAnimations();
    spin.pause();
    spin.currentTime = 0;
    return spin.effect.getTiming().duration / 1000;
  });
  const busy = normalize(await button.evaluate(inspect));
  if (!busy.disabled) throw Error("Unexpected submit state");
  const spinner = busy.children.find((n) => n.tag === "svg");
  await attachIcons(button, busy);
  geometry(spinner, spinner, busy.bounds, busy.bounds);
  busy.x = action.x;
  busy.y = action.y;
  busy.w = action.w;
  await page.waitForFunction(() => window.submitted !== undefined);
  const result = await page.evaluate(() => window.submitted);
  await icon.waitFor({ state: "detached" });
  action.submit = { busy, period, delay: delays[0] / 1000, result };
}
export async function captureRadios(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      wrapsField(inventory, id, "radio-group") ||
      id.startsWith("p-radio-group-"),
  );
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};`,
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(3500);
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const root = page.locator("main > :first-child"),
        controls = page.locator("main [role=radio]");
      const clear = () => page.mouse.move(width - 1, 790);
      const capture = async () => normalize(await root.evaluate(inspect));
      const selected = () =>
        controls.evaluateAll((nodes) =>
          nodes.findIndex((n) => n.matches("[aria-checked=true]")),
        );
      for (const id of ids)
        try {
          await clear();
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const info = await controls.evaluateAll((nodes) =>
            nodes.map((n, i) => ({
              clipped: getComputedStyle(n).clipPath === "inset(50%)",
              disabled: n.matches(
                "[aria-disabled=true],[data-disabled],:disabled",
              ),
              label: [...document.querySelectorAll("main label")].findIndex(
                (l) =>
                  l.contains(n) ||
                  (!!l.htmlFor &&
                    (l.htmlFor === n.id || l.control === n.nextElementSibling)),
              ),
            })),
          );
          const vectors = [];
          for (const svg of await root.locator("svg").all())
            vectors.push(await svg.evaluate(svgLayers));
          const initial = await selected();
          if (initial < 0) throw Error("Missing default value");
          const order = [
            initial,
            ...info.flatMap((c, i) =>
              !c.disabled && i !== initial ? [i] : [],
            ),
          ];
          const views = [],
            states = [],
            tips = [],
            navigation = [];
          const hasTips = inventory.examples[id].components.includes("tooltip");
          const popup = page.locator("[data-slot=tooltip-popup]");
          for (const index of order) {
            if (index !== initial) {
              const label = info[index].label;
              await (
                label < 0
                  ? controls.nth(index)
                  : page.locator("main label").nth(label)
              ).click();
            }
            await clear();
            await settle(page);
            if ((await selected()) !== index)
              throw Error("Selection failed " + index);
            const view = await capture();
            const otherWidth = width === 390 ? 640 : 490;
            await page
              .locator("main")
              .evaluate((n, w) => (n.style.width = w + "px"), otherWidth);
            await settle(page);
            const other = await capture();
            await page.locator("main").evaluate((n) => (n.style.width = ""));
            await settle(page);
            geometry(view, other, [0, 0, width, 800], [0, 0, otherWidth, 800]);
            const previews = all(view).filter((n) =>
              n.children.some((c) => c.tag === "svg"),
            );
            if (previews.length !== vectors.length)
              throw Error("Unexpected SVG grouping");
            previews.forEach((n, i) => {
              n.style.layers = vectors[i];
            });
            const buttons = choices(view);
            for (const [i, b] of buttons.entries()) {
              const target = controls.nth(i);
              const label = info[i].label;
              const wrapper =
                label < 0
                  ? undefined
                  : all(view).filter((n) => n.tag === "label")[label];
              const hit = wrapper && all(wrapper).includes(b) ? wrapper : b;
              hit.choice = true;
              hit.disabled = info[i].disabled;
              if (wrapper && wrapper !== hit) {
                wrapper.link = i;
                wrapper.disabled = hit.disabled;
              }
              if (hit !== b) b.focusIndex = i;
              await (
                wrapper && hit === wrapper
                  ? page.locator("main label").nth(label)
                  : target
              ).hover({ force: true });
              await settle(page);
              const hot = await capture();
              hit.hover =
                hit === b
                  ? choices(hot)[i]
                  : all(hot).filter((n) => n.tag === "label")[label];
              if (hasTips && !views.length) {
                await popup.waitFor();
                await settle(page);
                tips.push(await popup.evaluate(inspect));
                await clear();
                await popup.waitFor({ state: "hidden" });
              }
            }
            if (view.tag === "form")
              await captureSubmit(page, root, view, inspect, attachIcons);
            states.push({
              index,
              next: info.map((c, i) => order.indexOf(c.disabled ? index : i)),
            });
            views.push(view);
          }
          // Base UI only mounts the checked indicator. Preserve a stable slot across values.
          for (const [i, c] of info.entries()) {
            const items = views.map((v) => choices(v)[i]);
            const mark = items.find(
              (n) => n.children[0]?.slot === "radio-indicator",
            )?.children[0];
            if (mark)
              for (const n of items)
                if (!n.children.length) {
                  const hidden = structuredClone(mark);
                  for (const node of all(hidden)) node.style.opacity = 0;
                  n.children.push(hidden);
                }
          }
          for (const view of views)
            choices(view).forEach((b, i) => {
              if (info[i].clipped) b.hiddenRadio = true;
            });
          await clear();
          for (const [i, c] of info.entries()) {
            const target = controls.nth(i),
              dest = [];
            if (!c.disabled) {
              for (const key of [
                "ArrowRight",
                "ArrowLeft",
                "Home",
                "End",
                "ArrowDown",
                "ArrowUp",
              ]) {
                await target.focus();
                await page.keyboard.press(key);
                await settle(page);
                const focused = await controls.evaluateAll((nodes) =>
                  nodes.indexOf(document.activeElement),
                );
                const checked = await selected();
                dest.push(focused !== i && checked === focused ? focused : -1);
              }
              await target.focus();
              await settle(page);
              const style = (await target.evaluate(inspect)).style;
              if (style.ring)
                for (const view of views) {
                  const offset = style.ringOffset ?? 0;
                  choices(view)[i].style.keyRing = {
                    color: style.ring.color,
                    width: style.ring.width - offset,
                    offset,
                  };
                }
            }
            navigation.push(dest);
          }
          rows[id] = { states, views, tips, navigation, vertical: false, info };
        } catch (e) {
          throw Error(id + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/radios.json", JSON.stringify(result));
  writeRadioProbe(result);
  return result;
}
export function writeRadioProbe(result) {
  const cases = {};
  for (const [mode, rows] of Object.entries(result)) {
    const data = (cases[mode] = {});
    for (const [
      name,
      { info, states, navigation, views, tips },
    ] of Object.entries(rows)) {
      const v = views[0];
      const kind = all(v).some((n) => n.style.layers)
        ? "preview"
        : v.slot === "segmented-control"
          ? "segment"
          : tips.length
            ? "palette"
            : "dot";
      const bounds = all(v)
        .filter((n) => n.choice)
        .map((n) => n.bounds);
      data[name] = {
        kind,
        linked: all(v).some((n) => n.link !== undefined),
        info,
        navigation,
        bounds,
        states: states.map(({ index }, i) => {
          const view = views[i];

          const indicator = all(view).find(
            (n) => n.slot === "segmented-control-indicator",
          );
          return {
            index: index + 1,
            result: all(view).find((n) => n.submit)?.submit.result,

            offset: indicator?.bounds[0],
            width: indicator?.bounds[2],
            tip: tips[index] && all(tips[index]).find((n) => n.text)?.text,
          };
        }),
      };
    }
  }
  writeFileSync(
    "dist/radios.luau",
    readFileSync("tests/radios.luau", "utf8").replace(
      "-- REFERENCE",
      () =>
        "local cases=game:GetService('HttpService'):JSONDecode([=[" +
        JSON.stringify(cases) +
        "]=])",
    ),
  );
}
