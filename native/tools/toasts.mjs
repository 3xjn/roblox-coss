import { readFileSync, writeFileSync } from "node:fs";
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
  const ids = Object.keys(inventory.examples).filter((id) =>
    /^p-toast-(1|2|3|4|5|6|9|10|11)$/.test(id),
  );
  const { code, css } = await browserBundle(
    ids,
    `
import {flushSync} from "react-dom";
import {ToastProvider,toastManager} from "@/registry/default/ui/toast";
const root=createRoot(document.querySelector("main"));
const add=toastManager.add.bind(toastManager);
toastManager.add=(args)=>{window.meta={id:args.id,timeout:args.timeout};return add(args)};
window.titleOnly=()=>add({title:"Notification"});
window.show=(id,key)=>{const Demo=items[id];window.meta={};flushSync(()=>root.render(<ToastProvider key={key}><Demo/></ToastProvider>))};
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
          const list = p.locator("[data-slot=toast-viewport] [role=dialog]");
          const buttons = p.locator("main button");
          let key = 0;
          async function mount(id) {
            await p.mouse.move(1, 600);
            await p.evaluate(([id, k]) => window.show(id, k), [id, ++key]);
            await p.evaluate(() => document.fonts.ready);
            await settle(p);
          }
          async function fire(i, r = 0.5, delay = 0) {
            await p.evaluate((args) => window.fire(...args), [i, r, delay]);
            await list.first().waitFor();
            await settle(p);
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
            await mount(id);
            const source = readFileSync(
              registry + "/particles/" + id + ".tsx",
              "utf8",
            );
            const texts = source
              .match(/const TEXTS = (\[[\s\S]*?\]);/)?.[1]
              .match(/"[^"]+"/g);
            const report = source.includes("toastManager.update(");
            const promise = report || source.includes("toastManager.promise");
            const delay = promise
              ? Number(source.match(/setTimeout\([\s\S]*?}, (\d+)\);/)[1])
              : 0;
            const threshold = promise
              ? Number(source.match(/Math.random\(\) > ([\d.]+)/)[1])
              : 0;
            const group = (rows[id] = { stack, layers, buttons: [] });
            for (let i = 0; i < (await buttons.count()); i++) {
              await mount(id);
              const el = buttons.nth(i);
              const button = relative(await el.evaluate(inspect), [0, 0]);
              await el.hover();
              await settle(p);
              button.hot = await el.evaluate(inspect);
              const views = [];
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
