import { captureCopy } from "./copy.mjs";
import { captureSkeletons } from "./skeletons.mjs";
import { captureAvatars } from "./avatars.mjs";
import { readTip } from "./tips.mjs";
import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

const nodes = (n) => [n, ...n.children.flatMap(nodes)];
export const actions = {
  "p-badge-12": "link",
  "p-badge-19": "toggle",
  "p-badge-20": "remove",
  "p-button-17": "link",
  "p-button-18": "static",
  "p-button-19": "toggle",
  "p-button-22": "static",
  "p-button-24": "static",
  "p-button-26": "toggle",
  "p-button-27": "static",
  "p-button-28": "static",
  "p-button-33": "static",
  "p-button-35": "copy",
  "p-button-36": "copy",
  "p-button-37": "toggle",
  "p-button-38": "static",
  "p-button-39": "toggle",
  "p-button-41": "timed",
  "p-spinner-1": "static",
  "p-tooltip-1": "static",
  "p-tooltip-4": "static",
};

// Resolve CSS-only path transforms before serializing masks. In the browser
// each path rotates about the center of the same SVG viewport.
async function icons(root, tree, attachIcons) {
  const meta = await root.locator("svg:visible").evaluateAll((list) =>
    list.map((svg) => {
      const style = getComputedStyle(svg);
      if (style.fill !== "none") svg.setAttribute("fill", "currentColor");
      const animation = svg
        .getAnimations()
        .find((a) => a.effect.getTiming().iterations === Infinity);
      const children = Array.from(svg.children);
      const animated = children.some(
        (p) => getComputedStyle(p).transitionDuration !== "0s",
      );
      const fills = children.map((n) => getComputedStyle(n).fill);
      const layered = new Set(fills).size > 1 && !fills.includes("none");
      function color(fill) {
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      }
      return {
        width: svg.clientWidth,
        height: svg.clientHeight,
        period: animation?.effect.getTiming().duration / 1000 || 0,
        paths:
          animated || layered
            ? children.map((p) => {
                const s = getComputedStyle(p),
                  offset = s.translate.split(" ");
                return {
                  paint: layered ? color(s.fill) : undefined,
                  rotation: parseFloat(s.rotate) || 0,
                  dy:
                    ((parseFloat(offset[1]) || 0) * svg.clientHeight) /
                    svg.viewBox.baseVal.height,
                  duration: parseFloat(s.transitionDuration),
                  curve: s.transitionTimingFunction,
                };
              })
            : [],
      };
    }),
  );
  const elements = nodes(tree).filter((n) => n.tag === "svg");
  if (elements.length !== meta.length) throw Error("Incomplete SVG capture");
  await attachIcons(root, tree, "svg:visible");
  for (const [i, { period, paths, width, height }] of meta.entries()) {
    const n = elements[i];
    if (period) n.period = period;
    if (n.style.rotation) {
      n.x[1] += (n.style.width - width) / 2;
      n.y += (n.style.height - height) / 2;
      n.w = [0, width];
      n.style.width = width;
      n.style.height = height;
    }
    if (!paths.length) continue;
    const svg = root.locator("svg:visible").nth(i);
    // Isolate the masks in a temporary sibling without changing the example.
    for (const [index, p] of paths.entries()) {
      await svg.evaluate((s, index) => {
        const clone = s.cloneNode(true);
        clone.style.position = "absolute";
        Array.from(clone.children).forEach((c, i) => {
          if (i !== index) c.remove();
        });
        clone.dataset.isolate = "";
        s.after(clone);
      }, index);
      const layer = {
        ...n,
        children: [],
        x: [0, 0],
        y: 0,
        style: {
          ...n.style,
          opacity: 1,
          text: p.paint ?? n.style.text,
          rotation: p.rotation,
          durations: [p.duration],
          curve: p.curve,
        },
        motion: p.duration ? p.dy : undefined,
        stack: index + 1,
      };
      await attachIcons(root, layer, "svg[data-isolate]");
      await root.locator("[data-isolate]").evaluate((n) => n.remove());
      n.children.push(layer);
    }
    delete n.runs;
    n.tag = "div";
  }
}
export async function captureActions(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(actions);
  for (const id of ids)
    if (!inventory.examples[id] || inventory.examples[id].literalControl)
      throw Error("Unexpected action " + id);
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))};
 `,
  );
  const out = {};
  async function mode(key) {
    const width = key.endsWith("compact") ? 390 : 1024;
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    const cases = (out[key] = {});
    try {
      page.setDefaultTimeout(3000);
      await page.route("https://images.unsplash.com/**", (r) => r.abort());
      await page.setContent(
        documentHTML(
          key.startsWith("dark") ? "dark" : "light",
          faces,
          css +
            "main{width:256px;display:flex;align-items:flex-start;flex-direction:column}",
        ),
      );
      await page.addScriptTag({ content: code });
      const main = page.locator("main");
      async function stop() {
        await page.evaluate(() => {
          for (const a of document.getAnimations()) {
            if (a.effect.getTiming().iterations === Infinity) {
              a.pause();
              a.currentTime = 0;
            } else a.finish();
          }
        });
      }
      for (const [id, kind] of Object.entries(actions))
        try {
          await page.mouse.move(340, 600);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const group = (cases[id] = { kind, views: [] });
          async function read() {
            await stop();
            const tree = await main.evaluate(inspect);
            geometry(tree, tree, tree.bounds, tree.bounds);
            await icons(main, tree, attachIcons);
            const view = tree.children[0];
            if (!view || tree.children.length !== 1)
              throw Error("Expected one root");
            const all = nodes(view);
            const buttons = main.locator("button:visible,a:visible");
            const selectable = all.some((n) => n.slot === "checkbox");
            const controls = selectable
              ? [view]
              : all.filter((n) => n.tag === "button" || n.tag === "a");
            if (!selectable && controls.length !== (await buttons.count()))
              throw Error("Unexpected target count");
            for (const [i, n] of controls.entries()) {
              n.action = i + 1;
              if (n.disabled) continue;
              const el = selectable ? main.locator("label") : buttons.nth(i);
              if (n.tag === "a") group.href = await el.getAttribute("href");
              await el.hover();
              await stop();
              const target = selectable ? main.locator(":scope > *") : el;
              n.hot = await target.evaluate(inspect);
              if (inventory.examples[id].components.includes("tooltip"))
                n.tip = await readTip(page, id, inspect);
              await page.mouse.down();
              await stop();
              n.down = await target.evaluate(inspect);
              await page.mouse.move(340, 600);
              await page.mouse.up();
              await stop();
            }
            function clean(n, opacity = 1) {
              n.style.opacity *= opacity;
              n.children = n.children.filter(
                (c) =>
                  !["checkbox", "input"].includes(c.slot) && c.tag !== "input",
              );
              if (n.tag === "#text") n.style.opacity = opacity;
              for (const child of n.children) clean(child, n.style.opacity);
            }
            // CSS opacity composites the entire button once. Applying it to
            // each descendant would blend the label with a faded background.
            if (view.action && view.style.opacity < 1 && view.children.length) {
              view.composite = 1 - view.style.opacity;
              view.style.opacity = 1;
            }
            clean(view);
            group.views.push(view);
          }
          await read();
          if (kind === "copy") {
            const { value, delay } = await captureCopy(main.locator("button"));
            group.copy = value;
            group.delay = delay;
            await settle(page);
            await read();
            await page.evaluate(() => window.resetCopy());
            await settle(page);
          }
          if (kind === "toggle" || kind === "remove" || kind === "timed") {
            if (kind === "timed")
              await page.evaluate(() => {
                const timer = window.setTimeout;
                window.setTimeout = (fn, delay, ...args) => {
                  if (delay >= 500) {
                    window.delay = delay;
                    window.finish = () => fn(...args);
                    return 0;
                  }
                  return timer(fn, delay, ...args);
                };
                window.restore = () => (window.setTimeout = timer);
              });
            const trigger = main.locator("label,button").last();
            await trigger.evaluate((n) => n.click());
            await settle(page);
            if (kind === "remove") {
              if (await main.locator(":scope > *").count())
                throw Error("Dismiss did not remove");
            } else {
              await read();
              if (kind === "timed") {
                group.delay = await page.evaluate(() => {
                  window.restore();
                  window.finish();
                  return window.delay / 1000;
                });
                await settle(page);
              }
            }
          }
        } catch (e) {
          throw Error(id + " " + key + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["darkwide", "darkcompact", "lightwide", "lightcompact"].map(mode),
  );
  await captureAvatars(
    browser,
    faces,
    inventory,
    inspect,
    (root, tree) => icons(root, tree, attachIcons),
    out,
  );
  await captureSkeletons(browser, faces, inventory, inspect, attachIcons, out);
  writeFileSync("dist/actions.json", JSON.stringify(out));
  return out;
}
