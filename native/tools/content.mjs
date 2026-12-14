import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { tableLayouts } from "./tables.mjs";
import { geometry, settle } from "./tabs.mjs";

// Discover runs of container widths with identical line breaks and intrinsic
// sizing. Layout inside each run can then be expressed as UDim scale + offset.
export function intervals(root, [min, max] = [180, 1536]) {
  const main = root.parentElement;
  const nodes = [root, ...root.querySelectorAll("*:not(svg *)")];
  const leaves = nodes.filter((n) =>
    [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()),
  );
  for (const leaf of leaves) leaf.dataset.measureLines = "";
  const fragments = nodes.flatMap((n) =>
    [...n.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()),
  );
  const memo = new Map();
  function key(w) {
    if (memo.has(w)) return memo.get(w);
    main.style.width = w + "px";
    const boxes = nodes.map((n) => n.getBoundingClientRect());
    const lines = fragments.map((el) => {
      const range = document.createRange(),
        breaks = [];
      let previous;
      for (const word of el.textContent.matchAll(/[^\s-]+-?|-+/g)) {
        range.setStart(el, word.index);
        range.setEnd(el, word.index + word[0].length);
        const y = range.getBoundingClientRect().y;
        if (previous !== y) breaks.push(word.index);
        previous = y;
      }
      return breaks;
    });
    main.style.width = w + 1 + "px";
    const signature = JSON.stringify([
      lines,
      nodes.map((n, i) => {
        const rect = n.getBoundingClientRect();
        const { width, x } = boxes[i];
        return [
          Math.abs(rect.width - width) < 0.001
            ? Math.round(width * 64)
            : "fluid",
          Math.round((rect.x - x) * 8),
        ];
      }),
    ]);
    memo.set(w, signature);
    return signature;
  }
  const starts = [min];
  function split(a, b) {
    if (key(a) === key(b)) return;
    if (b === a + 1) {
      starts.push(b);
      return;
    }
    const m = Math.floor((a + b) / 2);
    split(a, m);
    split(m, b);
  }
  split(min, max);
  main.style.width = "";
  return starts.map((a, i) => [a, (starts[i + 1] ?? max + 1) - 1]);
}
function flatten(n) {
  return [n, ...n.children.flatMap(flatten)];
}
export function prepare(n) {
  const s = n.style;
  if (
    n.text &&
    ["left", "start"].includes(s.textAlign) &&
    s.justify !== "center"
  )
    s.inlineText = true;
  // Rotation changes the axis-aligned DOM bounds. Recover the pre-rotation
  // rectangle about its transformed center for Roblox's center pivot.
  if (s.rotation && Math.abs(s.rotation) !== 180) {
    const a = (Math.abs(s.rotation) * Math.PI) / 180,
      c = Math.cos(a),
      t = Math.sin(a);
    const [x, y, w, h] = n.bounds;
    s.width = (w * c - h * t) / (c * c - t * t);
    s.height = (h * c - w * t) / (c * c - t * t);
    n.bounds = [
      x + (w - s.width) / 2,
      y + (h - s.height) / 2,
      s.width,
      s.height,
    ];
    s.nativeRotation = s.rotation;
  }
  n.children.forEach(prepare);
  return n;
}
// The viewport's scroll extent is independent of its border box. Keep the
// content tree in viewport coordinates and lower the transient bars separately.
async function scrollLayouts(page, root, resize, inspect) {
  const viewport = root.locator("[data-slot=scroll-area-viewport]");
  const scroll = async (w) => {
    await resize(w);
    await settle(page);
    await viewport.evaluate((el) => {
      for (const leaf of el.querySelectorAll("p"))
        leaf.dataset.measureLines = "";
    });
    const view = prepare(await root.evaluate(inspect));
    const panel = view.children.find((n) => n.slot === "scroll-area-viewport");
    const content = panel.children[0];
    if (content.slot !== "scroll-area-content")
      throw Error("Unexpected scroll content");
    const spec = await viewport.evaluate((el) => {
      const s = getComputedStyle(el),
        root = getComputedStyle(document.documentElement);
      const size = s.getPropertyValue("--fade-size").trim();
      if (s.maskImage !== "none" && !size.endsWith("rem"))
        throw Error("Unsupported scroll mask");
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.fillStyle = root.backgroundColor;
      ctx.fillRect(0, 0, 1, 1);
      return {
        width: el.scrollWidth > el.clientWidth ? el.scrollWidth : 0,
        height: el.scrollHeight > el.clientHeight ? el.scrollHeight : 0,
        fade:
          s.maskImage === "none"
            ? 0
            : parseFloat(size) * parseFloat(root.fontSize),
        background: [...ctx.getImageData(0, 0, 1, 1).data],
      };
    });
    const bars = view.children.filter(
      (n) => n.slot === "scroll-area-scrollbar",
    );
    if (
      !bars.length ||
      bars.length !== Number(!!spec.width) + Number(!!spec.height)
    )
      throw Error("Missing scrollbars");
    const bar = bars[0],
      thumb = bar.children[0];
    const margin = Math.min(
      bar.bounds[0] - panel.bounds[0],
      bar.bounds[1] - panel.bounds[1],
    );
    const thickness = Math.min(bar.style.width, bar.style.height);
    const timings = await root
      .locator("[data-slot=scroll-area-scrollbar]")
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return [
          parseFloat(s.transitionDuration),
          parseFloat(s.transitionDelay),
        ];
      });
    view.scroll = {
      ...spec,
      margin,
      thickness,
      color: thumb.style.bg,
      radius: thumb.style.radius,
      duration: timings[0],
      delay: timings[1],
    };
    view.children = [content];
    // geometry() will use the border box as parent; rebase its first child
    // to the ScrollingFrame's inner origin after deriving the scales.
    return view;
  };
  const wide = await scroll(1536);
  await page.mouse.move(45, 45);
  await settle(page);
  const active = await root
    .locator("[data-slot=scroll-area-scrollbar]")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      if (Number(s.opacity) !== 1) throw Error("Expected visible scrollbar");
      return {
        show: parseFloat(s.transitionDuration),
        curve: s.transitionTimingFunction,
      };
    });
  await page.mouse.move(2, 750);
  await settle(page);
  const cap = wide.style.maxWidth || 1536;
  const layouts = [];
  for (const [a, b] of [
    [180, cap],
    [cap + 1, 1536],
  ]) {
    if (a > b) continue;
    const view = await scroll(b),
      other = await scroll(a);
    if (JSON.stringify(view.scroll) !== JSON.stringify(other.scroll))
      throw Error("Nonlinear scroll extent");
    geometry(view, other, [0, 0, b, 800], [0, 0, a, 800]);
    const c = view.children[0],
      s = view.style.sides;
    c.x = [0, 0];
    c.y = 0;
    c.w = [1, 0];
    if (!s.every((n) => n === s[0])) throw Error("Asymmetric scroll border");
    view.style.minContainer = a;
    Object.assign(view.scroll, active);
    layouts.push(view);
  }
  return layouts;
}

export async function captureContent(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      /^p-table-[123567]$/.test(id) ||
      /^p-(alert|kbd|empty|separator|collapsible|frame|scroll-area)-\d+$/.test(
        id,
      ),
  );
  const { code, css } = await browserBundle(
    ids,
    'import {flushSync} from "react-dom";const root=createRoot(document.querySelector("main"));window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))}',
  );
  const result = {};
  async function mode(theme, width) {
    const groups = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.setContent(
        documentHTML(theme, faces, css + "main{width:344px}"),
      );
      await page.addScriptTag({ content: code });
      const main = page.locator("main"),
        root = page.locator("main>:first-child");
      const resize = (w) =>
        main.evaluate((n, w) => (n.style.width = w ? w + "px" : ""), w);
      const read = async (w) => {
        await resize(w);
        return prepare(await root.evaluate(inspect));
      };
      for (const id of ids)
        try {
          await page.mouse.move(2, 750);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          if (id.startsWith("p-table-")) {
            groups[id] = await tableLayouts(
              page,
              root,
              read,
              inspect,
              attachIcons,
            );
            await resize(0);
            continue;
          }
          if (id.startsWith("p-scroll-area-")) {
            groups[id] = await scrollLayouts(page, root, resize, inspect);
            await resize(0);
            continue;
          }
          const trigger = root.locator("[data-slot=collapsible-trigger]");
          const closed = (await trigger.count()) ? await read(344) : undefined;
          const buttons = [];
          for (const b of await main.locator("button").all()) {
            await b.hover();
            await settle(page);
            const hover = await b.evaluate(inspect);
            await page.mouse.down();
            await settle(page);
            const press = await b.evaluate(inspect);
            await page.mouse.up();
            for (const prop of ["scale", "sides", "edge", "bg", "text"])
              if (
                JSON.stringify(hover.style[prop]) !==
                JSON.stringify(press.style[prop])
              )
                throw Error("Unsupported pressed button " + prop);
            buttons.push({ hover, press });
          }
          await page.mouse.move(2, 750);
          await settle(page);
          if (closed) {
            await page.waitForFunction(
              () =>
                document.querySelector("[aria-expanded=true]") &&
                !document.querySelector("[data-starting-style]"),
              undefined,
              { timeout: 2000 },
            );
            await settle(page);
          }
          const icons = await read(344);
          const closedArrow =
            closed &&
            flatten(closed)
              .find((n) => n.slot === "collapsible-trigger")
              .children.find((c) => c.tag === "svg");
          const opened = flatten(icons).find(
            (n) => n.slot === "collapsible-panel",
          );
          if (
            closed &&
            (!opened ||
              Math.abs(
                icons.style.height - closed.style.height - opened.style.height,
              ) > 0.05 ||
              closedArrow.style.rotation !== 0)
          )
            throw Error("Unexpected disclosure geometry");

          await attachIcons(root, icons);
          const masks = flatten(icons)
            .filter((n) => n.runs)
            .map((n) => n.runs);
          const layouts = [];
          async function capture(md) {
            for (const [a, b] of await root.evaluate(intervals)) {
              const view = await read(b),
                other = await read(a);
              geometry(view, other, [0, 0, b, 800], [0, 0, a, 800]);
              if (closed) {
                const panel = flatten(view).find(
                  (c) => c.slot === "collapsible-panel",
                );
                const arrow = flatten(view)
                  .find((n) => n.slot === "collapsible-trigger")
                  .children.find((c) => c.tag === "svg");
                if (
                  arrow.style.rotation !== 180 ||
                  Math.abs(
                    view.style.height -
                      panel.style.height -
                      closed.style.height,
                  ) > 0.1
                )
                  throw Error("Unexpected panel or arrow");
                arrow.foldArrow = true;
                view.foldPanel = panel;
                const mark = (n) => {
                  const grows = n === panel || n.children.some(mark);
                  if (grows) n.fold = true;
                  return grows;
                };
                mark(view);
              }
              view.style.minContainer = a;
              if (md) view.style.medium = true;
              let icon = 0,
                button = 0;
              for (const n of flatten(view)) {
                if (n.tag === "svg") n.runs = masks[icon++];
                if (n.tag === "button") n.actionPaint = buttons[button++];
              }
              if (icon !== masks.length || button !== buttons.length)
                throw Error("Changing structure");
              if (b - a > 1) {
                const midpoint = Math.floor((a + b) / 2),
                  sample = await read(midpoint);
                function check(n, r, parent) {
                  const [x, y, w, h] = r.bounds;
                  const resolve = ([scale, offset]) =>
                    parent[2] * scale + offset;
                  if (
                    n.text !== r.text ||
                    Math.abs(x - parent[0] - resolve(n.x)) > 1 ||
                    Math.abs(w - resolve(n.w)) > 1 ||
                    Math.abs(y - parent[1] - n.y) > 0.1 ||
                    Math.abs(h - n.style.height) > 0.1
                  )
                    throw Error(
                      "Nonlinear layout " +
                        [
                          n.slot,
                          a,
                          b,
                          midpoint,
                          x,
                          w,
                          n.x,
                          n.w,
                          n.text,
                          r.text,
                        ],
                    );
                  n.children.forEach((c, i) =>
                    check(c, r.children[i], r.bounds),
                  );
                }
                check(view, sample, [0, 0, midpoint, 800]);
              }
              layouts.push(view);
            }
            await resize(0);
          }
          await capture(false);
          if (width === 1024) {
            const before = await read(344);
            await page.setViewportSize({ width: 700, height: 800 });
            await settle(page);
            if (JSON.stringify(before) !== JSON.stringify(await read(344)))
              await capture(true);
            await page.setViewportSize({ width, height: 800 });
            await settle(page);
          }
          groups[id] = layouts;
        } catch (e) {
          throw Error(id + " " + theme + width + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["light", "dark"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/content.json", JSON.stringify(result));
  writeContentProbe(result);
  return result;
}

export function writeContentProbe(result) {
  const cases = [];
  for (const [mode, groups] of Object.entries(result)) {
    for (const viewport of mode.endsWith("compact") ? [390] : [1024, 700]) {
      const targets = {};
      for (const [name, all] of Object.entries(groups)) {
        if (all[0].fold) continue;
        const rows = all.filter((n) => !!n.style.medium === (viewport === 700));
        if (!rows.length) continue;
        const checks = (targets[name] = []);
        for (const [i, n] of rows.entries()) {
          const start = n.style.minContainer,
            end = (rows[i + 1]?.style.minContainer ?? 1537) - 1;
          for (const width of new Set([start, end])) {
            const text = flatten(n)
              .map((c) => c.text)
              .filter(Boolean)
              .sort()
              .join("|");
            const action = n.children.find((c) => c.slot === "alert-action");
            checks.push({
              width,
              height: n.style.height,
              text,
              action: action
                ? [action.x[0] * width + action.x[1], action.y]
                : undefined,
            });
          }
        }
      }
      cases.push({ dark: mode.startsWith("dark"), viewport, groups: targets });
    }
  }
  writeFileSync(
    "dist/content.luau",
    readFileSync("tests/content.luau", "utf8").replace(
      "-- EXPECTED",
      'local expected=game:GetService("HttpService"):JSONDecode([=[' +
        JSON.stringify(cases) +
        "]=])",
    ),
  );
}
