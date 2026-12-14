import { readFileSync, writeFileSync } from "node:fs";
import { readTip } from "./tips.mjs";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML, settle } from "./browser.mjs";

const flat = (n) => [n, ...n.children.flatMap(flat)];
function relative(n, origin) {
  n.x = [0, n.bounds[0] - origin[0]];
  n.y = n.bounds[1] - origin[1];
  n.w = [0, n.bounds[2]];
  return n;
}
export async function captureToasts(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      /^p-toast-\d+$/.test(id) || id === "p-button-40" || id === "p-toggle-8",
  );
  const { code, css } = await browserBundle(
    ids,
    `
import {flushSync} from "react-dom";
import {ToastProvider,toastManager,AnchoredToastProvider,anchoredToastManager} from "@/registry/default/ui/toast";
const root=createRoot(document.querySelector("main"));
const add=toastManager.add.bind(toastManager);
toastManager.add=(args)=>{window.meta={id:args.id,timeout:args.timeout};return add(args)};
const anchoredAdd=anchoredToastManager.add.bind(anchoredToastManager);
anchoredToastManager.add=args=>{window.meta={id:args.id,timeout:args.timeout};return anchoredAdd(args)};
Object.defineProperty(navigator,"clipboard",{value:{writeText:async value=>{window.copied=value}}});
window.titleOnly=()=>add({title:"Notification"});
window.show=(id,key,anchor)=>{const Demo=items[id];window.copied=undefined;const Provider=anchor?AnchoredToastProvider:ToastProvider;document.querySelector("main").style.cssText=anchor?"position:absolute;top:300px;left:125px":"";window.meta={};flushSync(()=>root.render(<Provider key={key}><Demo/></Provider>))};
window.fire=(i,r,delay)=>{
  const random=Math.random, later=window.setTimeout;
  Math.random=()=>r;
  if(delay)window.setTimeout=(fn,ms,...rest)=>{if(ms===delay){window.finish=fn;return -1}return later(fn,ms,...rest)};
  try{document.querySelectorAll('main button')[i].click()}
  finally{Math.random=random;window.setTimeout=later}
};
`,
  );
  const provider = readFileSync(
    "node_modules/@base-ui/react/toast/provider/ToastProvider.js",
    "utf8",
  );
  const timeout = Number(provider.match(/timeout = (\d+)/)[1]),
    limit = Number(provider.match(/limit = (\d+)/)[1]);
  const result = {};
  await Promise.all(
    ["darkwide", "lightwide", "darkcompact", "lightcompact"].map(
      async (mode) => {
        const width = mode.endsWith("wide") ? 1024 : 390;
        const rows = (result[mode] = {});
        const p = await browser.newPage({ viewport: { width, height: 800 } });
        p.setDefaultTimeout(3500);
        try {
          await p.setContent(
            documentHTML(
              mode.startsWith("dark") ? "dark" : "light",
              faces,
              css + "main{display:flex;width:256px;align-items:start}",
            ),
          );
          await p.addScriptTag({ content: code });
          const list = p.locator("[data-slot^=toast-viewport] [role=dialog]");
          const buttons = p.locator("main button");
          let key = 0;
          async function mount(id, anchor = false) {
            await p.mouse.move(1, 600);
            await p.evaluate(
              ([id, k, a]) => window.show(id, k, a),
              [id, ++key, anchor],
            );
            await p.evaluate(() => document.fonts.ready);
            await settle(p);
          }
          async function fire(i, r = 0.5, delay = 0) {
            await p.evaluate((args) => window.fire(...args), [i, r, delay]);
            await list.first().waitFor();
            await settle(p);
          }
          async function captureReplay(i, views) {
            if (views[0].dedup) {
              await p.evaluate((i) => window.fire(i, 0.5, 0), i);
              await p.waitForFunction(() =>
                document
                  .getAnimations()
                  .some((a) => a.animationName?.startsWith("toast-")),
              );
              views[0].replay = await p.evaluate(() => {
                const animation = document
                  .getAnimations()
                  .find((a) => a.animationName?.startsWith("toast-"));
                const timing = animation.effect.getTiming();
                return {
                  duration: timing.duration / 1000,
                  curve: animation.effect
                    .getKeyframes()[0]
                    .easing.match(/cubic-bezier\(([^)]+)\)/)[1]
                    .split(",")
                    .map(Number),
                  frames: animation.effect
                    .getKeyframes()
                    .map((f) => [
                      f.computedOffset,
                      parseFloat(f.scale ?? "1"),
                      parseFloat(f.translate ?? "0"),
                    ]),
                };
              });
              if ((await list.count()) !== 1)
                throw Error("Duplicate toast ID created multiple entries");
            }
          }
          async function capture() {
            await settle(p);
            const el = list.first();
            const meta = await el.evaluate((n) => {
              const icon = n.querySelector("svg");
              const animation = icon?.getAnimations()[0];
              if (animation) {
                animation.pause();
                animation.currentTime = 0;
              }
              n.querySelector("[data-slot=toast-description]")?.setAttribute(
                "data-measure-lines",
                "",
              );
              return {
                ...window.meta,
                type: n.dataset.type,
                period: animation?.effect.getTiming().duration,
              };
            });
            const box = await el.evaluate(inspect);
            await attachIcons(el, box);
            const nodes = flat(box);
            const parts = {};
            for (const [key, slot] of Object.entries({
              title: "toast-title",
              description: "toast-description",
              icon: "svg",
              action: "toast-action",
            })) {
              const n = nodes.find((n) => n.slot === slot);
              if (n) parts[key] = relative(n, box.bounds);
            }
            if (!parts.title?.text) throw Error("Missing upstream toast title");
            if (parts.action) {
              const button = el.locator("[data-slot=toast-action]");
              await button.hover();
              await settle(p);
              parts.action.hot = await button.evaluate(inspect);
            }
            const duration =
              meta.type === "loading" ? 0 : (meta.timeout ?? timeout);
            return {
              box: relative(box, box.bounds),
              ...parts,
              timeout: duration / 1000,
              period: (meta.period ?? 0) / 1000,
              dedup: meta.id,
            };
          }
          // Measure the live stack before reducing its repeated nodes to a template.
          await mount("p-toast-1");
          for (let i = 0; i < limit; i++) await fire(0);
          const stack = await list.evaluateAll((ns) => {
            const [a, b] = ns.map((n) => n.getBoundingClientRect());
            const style = getComputedStyle(ns[0]);
            const viewport = getComputedStyle(ns[0].parentElement);
            return {
              gap: a.y - b.y,
              shrink: 1 - b.width / a.width,
              inset: parseFloat(viewport.right),
              width: parseFloat(viewport.maxWidth),
              duration: parseFloat(style.transitionDuration),
              curve: style.transitionTimingFunction
                .match(/cubic-bezier\(([^)]+)\)/)[1]
                .split(",")
                .map(Number),
            };
          });
          const layers = await Promise.all(
            (await list.all()).map(async (el) => {
              const n = await el.evaluate(inspect);
              n.children = [];
              return relative(n, n.bounds);
            }),
          );
          await list.first().hover();
          await settle(p);
          stack.expandedGap = await list.evaluateAll(
            (ns) =>
              ns[0].getBoundingClientRect().top -
              ns[1].getBoundingClientRect().bottom,
          );
          stack.limit = limit;
          const rootSource = readFileSync(
            "node_modules/@base-ui/react/toast/root/ToastRoot.js",
            "utf8",
          );
          stack.swipe = Number(
            rootSource.match(/const SWIPE_THRESHOLD = (\d+)/)[1],
          );
          stack.reverse = Number(
            rootSource.match(/const REVERSE_CANCEL_THRESHOLD = (\d+)/)[1],
          );
          for (const id of ids) {
            const source = readFileSync(
              registry + "/particles/" + id + ".tsx",
              "utf8",
            );
            const anchored = source.includes("anchoredToastManager");
            await mount(id, anchored);
            const texts = source
              .match(/const TEXTS = (\[[\s\S]*?\]);/)?.[1]
              .match(/"[^"]+"/g);
            const inlineCancel =
              source.includes("toastManager.close(") &&
              source.includes("AbortController");
            const report =
              inlineCancel || source.includes("toastManager.update(");
            const promise = report || source.includes("toastManager.promise");
            const delay = promise
              ? Number(source.match(/setTimeout\([\s\S]*?}, (\d+)\);/)[1])
              : 0;
            const threshold = promise
              ? Number(source.match(/Math.random\(\) > ([\d.]+)/)[1])
              : 0;
            const group = (rows[id] = { stack, layers, buttons: [] });
            for (let i = 0; i < (await buttons.count()); i++) {
              await mount(id, anchored);
              const el = buttons.nth(i);
              const button = relative(await el.evaluate(inspect), [0, 0]);
              await el.hover();
              await settle(p);
              button.hot = await el.evaluate(inspect);
              const views = [];
              if (anchored) {
                relative(button, button.bounds);
                const anchor = {};
                if (source.includes("TooltipTrigger")) {
                  await attachIcons(el, button);
                  anchor.icon = relative(
                    button.children.find((n) => n.tag === "svg"),
                    button.bounds,
                  );
                  anchor.tip = await readTip(p, id, inspect);
                  const explicit = source.match(
                    /<TooltipTrigger\s+delay=\{(\d+)\}/,
                  );
                  if (explicit)
                    anchor.tip.hint.delay = Number(explicit[1]) / 1000;
                  relative(anchor.tip, anchor.tip.bounds);
                }
                await p.mouse.move(1, 600);
                const wait = Number(
                  source.match(/setTimeout\([\s\S]*?}, (\d+)\);/)?.[1] ?? 0,
                );
                await p.evaluate((ms) => window.fire(0, 0.5, ms), wait);
                await settle(p);
                if (wait || source.includes("useCopyToClipboard")) {
                  await p.waitForFunction(
                    () => document.querySelector("main button").disabled,
                  );
                  const busy = await el.evaluate(inspect);
                  await attachIcons(el, busy);
                  anchor.busy = relative(busy, busy.bounds);
                  const parts = flat(busy);
                  anchor.busyIcon = relative(
                    parts.find((n) => n.tag === "svg"),
                    busy.bounds,
                  );
                  const label = parts.find((n) => n.slot === "text");
                  if (label) anchor.busyLabel = relative(label, busy.bounds);
                  anchor.period = await el
                    .locator("svg")
                    .evaluate(
                      (n) =>
                        (n.getAnimations()[0]?.effect.getTiming().duration ??
                          0) / 1000,
                    );
                  anchor.copy = await p.evaluate(() => window.copied);
                  if (wait) await p.evaluate(() => window.finish());
                }
                await list.first().waitFor();
                await p.waitForTimeout(100);
                const view = await capture();
                const point = await el.boundingBox();
                const side = await p
                  .locator("[data-slot=toast-positioner]")
                  .getAttribute("data-side");
                if (side !== "top")
                  throw Error("Unexpected anchor side " + side);
                anchor.gap = Math.round(
                  point.y - view.box.bounds[1] - view.box.bounds[3],
                );
                anchor.duration = await list
                  .first()
                  .evaluate((n) =>
                    parseFloat(getComputedStyle(n).transitionDuration),
                  );
                const popup = list.first();
                const motion = await popup.evaluate((n) => {
                  const curve = getComputedStyle(n)
                    .transitionTimingFunction.match(
                      /cubic-bezier\(([^)]+)\)/,
                    )[1]
                    .split(",")
                    .map(Number);
                  const start = n.cloneNode(true);
                  start.style.transition = "none";
                  start.setAttribute("data-starting-style", "");
                  n.after(start);
                  const scale = parseFloat(getComputedStyle(start).scale);
                  start.remove();
                  if (!Number.isFinite(scale))
                    throw Error("Missing anchored toast scale");
                  return { curve, scale };
                });
                Object.assign(anchor, motion);
                if (anchor.copy) {
                  await popup
                    .locator("[data-slot=toast-title]")
                    .evaluate(
                      (title, url) => (title.textContent = url),
                      anchor.copy,
                    );
                  await settle(p);
                  const manual = await popup.evaluate(inspect);
                  anchor.manualSize = relative(manual, manual.bounds);
                }
                if (button.slot === "toggle") {
                  if ((await el.getAttribute("aria-pressed")) !== "true")
                    throw Error("Anchored toggle did not stay pressed");
                  const pressed = await el.evaluate(inspect);
                  await attachIcons(el, pressed);
                  anchor.pressed = relative(pressed, pressed.bounds);
                  anchor.pressedIcon = relative(
                    pressed.children.find((n) => n.tag === "svg"),
                    pressed.bounds,
                  );
                  await el.hover();
                  await settle(p);
                  pressed.hot = await el.evaluate(inspect);
                  anchor.pressedTip = await readTip(p, id, inspect);
                  relative(anchor.pressedTip, anchor.pressedTip.bounds);
                  await el.click();
                  await list.first().waitFor({ state: "detached" });
                  if ((await el.getAttribute("aria-pressed")) !== "false")
                    throw Error("Anchored toggle did not clear");
                  for (const node of [pressed, anchor.pressedTip])
                    button.unsupported.push(...node.unsupported);
                }
                views.push(view);
                await captureReplay(i, views);
                group.buttons.push({
                  button,
                  views,
                  anchor,
                  delay: wait / 1000,
                  threshold: 0,
                  sequence: false,
                });
                continue;
              }
              let download;
              if (report) {
                await attachIcons(el, button);
                const icon = relative(
                  button.children.find((n) => n.tag === "svg"),
                  button.bounds,
                );
                const label = relative(
                  button.children.find((n) => n.slot === "text"),
                  button.bounds,
                );
                const [_, cap, range, base, tick] = source.match(
                  /Math.min\((\d+), prev \+ Math.round\(Math.random\(\) \* (\d+) \+ (\d+)\)\),\s*\);\s*}, (\d+)\)/,
                );
                download = {
                  icon,
                  label,
                  cap: +cap,
                  range: +range,
                  base: +base,
                  tick: +tick / 1000,
                };
              }
              if (inlineCancel) {
                // This variant closes the pending toast on success. Only
                // rejection and cancellation enqueue a second notification.
                for (const outcome of ["failed", "cancelled", "success"]) {
                  await mount(id);
                  await fire(i, outcome === "failed" ? 0.01 : 0.99, delay);
                  const root = p.locator("main > [data-slot=group]");
                  await root.waitFor();
                  if (!views.length) {
                    views.push(await capture());
                    const period = await root
                      .locator("svg")
                      .first()
                      .evaluate((n) => {
                        const a = n.getAnimations()[0];
                        a.pause();
                        a.currentTime = 0;
                        return a.effect.getTiming().duration / 1000;
                      });
                    const tree = await root.evaluate(inspect);
                    await attachIcons(root, tree);
                    const [busy, divider, cancel] = tree.children;
                    const [loading, percent] = busy.children;
                    busy.partial = cancel.partial = true;
                    await el.hover();
                    await settle(p);
                    cancel.hot = await el.evaluate(inspect);
                    const tip = await readTip(p, id, inspect);
                    Object.assign(download, {
                      period,
                      busy: relative(busy, tree.bounds),
                      loading: relative(loading, busy.bounds),
                      percent: relative(percent, busy.bounds),
                      divider: relative(divider, tree.bounds),
                      cancel: relative(cancel, tree.bounds),
                      cancelIcon: relative(cancel.children[0], cancel.bounds),
                      tip: relative(tip, tip.bounds),
                      group: relative(tree, tree.bounds),
                    });
                    await p.mouse.move(1, 600);
                  }
                  if (outcome === "cancelled") await el.click();
                  else await p.evaluate(() => window.finish());
                  await root.waitFor({ state: "detached" });
                  await p.waitForTimeout(550);
                  if (outcome === "success") {
                    if (await list.count())
                      throw Error(
                        "Download success must dismiss pending toast",
                      );
                  } else {
                    if ((await list.count()) !== 1)
                      throw Error("Expected one replacement toast");
                    views.push(await capture());
                  }
                }
                group.buttons.push({
                  button,
                  views,
                  delay: delay / 1000,
                  threshold,
                  download,
                  sequence: false,
                });
                continue;
              }
              for (let k = 0; k < (texts?.length ?? (promise ? 2 : 1)); k++) {
                await mount(id);
                await fire(
                  i,
                  promise
                    ? k
                      ? 0.99
                      : 0.01
                    : (k + 0.5) / (texts?.length ?? 2),
                  delay,
                );
                if (!promise || !k) views.push(await capture());
                if (download && !k) {
                  const busy = relative(await el.evaluate(inspect), [0, 0]);
                  const [loading, percent] = busy.children;
                  download.busy = busy;
                  download.loading = relative(loading, busy.bounds);
                  download.percent = relative(percent, busy.bounds);
                }
                if (promise) {
                  await p.evaluate(() => window.finish());
                  await p.waitForFunction(
                    () =>
                      document.querySelector("[data-slot=toast-title]")?.dataset
                        .type !== "loading",
                  );
                  await settle(p);
                  views.push(await capture());
                }
                if (views[0].action && !report) {
                  await list.first().locator("button").click();
                  await settle(p);
                  views.push(await capture());
                }
              }
              if (report) {
                await mount(id);
                await fire(i, 0.5, delay);
                await list.first().locator("button").click();
                await settle(p);
                views.push(await capture());
              }
              if (id === "p-toast-1") {
                await mount(id);
                await p.evaluate(() => window.titleOnly());
                await list.first().waitFor();
                views.push(await capture());
              }
              if (texts) {
                for (const [k, v] of views.entries())
                  if (
                    v.description.text.replace(/\s+/g, " ") !==
                    JSON.parse(texts[k])
                  )
                    throw Error("Uncaptured toast variation");
              }
              await captureReplay(i, views);
              group.buttons.push({
                button,
                views,
                delay: delay / 1000,
                threshold,
                download,
                sequence: !!texts,
              });
            }
          }
        } finally {
          await p.close();
        }
      },
    ),
  );
  writeFileSync("dist/toasts.json", JSON.stringify(result));
  return result;
}
