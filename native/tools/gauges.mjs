import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

// Drive upstream intervals explicitly so reading two widths cannot advance
// the example. Validate the update rule against the real component.
const render = `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 let timer;
 window.setInterval=(callback,ms)=>{
 if(timer)throw Error("Unexpected concurrent timers");
 timer={callback,ms}; return 1;
 };
 window.clearInterval=()=>{timer=undefined};
 window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))};
 window.tick=random=>{
 const original=Math.random;
 try{Math.random=()=>random;flushSync(()=>timer.callback())}finally{Math.random=original}
 };
 window.period=()=>timer?.ms;
`;
async function behavior() {
  const root = document.querySelector("main>:first-child");
  const attr = (k) => Number(root.getAttribute("aria-value" + k));
  const min = attr("min"),
    max = attr("max"),
    initial = attr("now");
  const spec = { min, max, initial };
  if (!(max > min && initial >= min && initial <= max))
    throw Error("Missing numeric range");
  if (!window.period()) return spec;
  const indicator = root.querySelector("[data-slot$=-indicator]");
  const before = indicator.offsetWidth;
  window.tick(0.999999);
  const increment = attr("now") - initial;
  if (!before || increment <= 0 || initial + increment >= max)
    throw Error("Cannot infer progress distribution");
  const anim = indicator
    .getAnimations()
    .find((a) => a.transitionProperty === "width");
  if (!anim) throw Error("No indicator width transition");
  const duration = anim.effect.getTiming().duration;
  anim.pause();
  const samples = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    anim.currentTime = t * duration;
    return (
      indicator.getBoundingClientRect().width /
      indicator.parentElement.getBoundingClientRect().width
    );
  });
  anim.finish();
  let value = initial + increment;
  for (const random of [0, 0.01, 0.24, 0.5, 0.78, 0.999999, 0.999999, 0.3]) {
    window.tick(random);
    value = Math.min(max, Math.round(value + random * increment));
    if (attr("now") !== value)
      throw Error("Progress rule changed: " + value + " / " + attr("now"));
  }
  if (value !== max) throw Error("Incomplete timer replay");
  return { ...spec, period: window.period() / 1000, increment, samples };
}
export async function captureGauges(browser, faces, inventory, inspect) {
  const names = Object.keys(inventory.examples).filter((n) =>
    /^p-(meter|progress)-\d+$/.test(n),
  );
  const { code, css } = await browserBundle(names, render);
  const modes = {};
  async function mode(theme, width) {
    const page = await browser.newPage({ viewport: { width, height: 640 } });
    const groups = (modes[theme + (width === 390 ? "compact" : "wide")] = {});
    try {
      await page.setContent(
        documentHTML(theme, faces, css + "main{width:320px}"),
      );
      await page.addScriptTag({ content: code });
      const root = page.locator("main>:first-child");
      const measure = async (w) => {
        await page
          .locator("main")
          .evaluate((n, w) => (n.style.width = w + "px"), w);
        await settle(page);
        const view = await root.evaluate(inspect);
        // Base UI appends a clipped live-region sentinel outside normal flow.
        view.children = view.children.filter(
          (n) =>
            !(
              n.role === "presentation" &&
              n.bounds[2] === 1 &&
              n.bounds[3] === 1
            ),
        );
        return view;
      };
      for (const id of names) {
        await page.evaluate(async (id) => {
          window.show(id);
          await document.fonts.ready;
        }, id);
        const view = await measure(320),
          other = await measure(576);
        geometry(view, other, [0, 0, 320, 640], [0, 0, 576, 640]);
        const track = view.children.find((n) => n.slot.endsWith("-track"));
        const bar = track.children[0];
        const { samples, ...spec } = await page.evaluate(behavior);
        const ratio = (spec.initial - spec.min) / (spec.max - spec.min);
        if (
          track.children.length !== 1 ||
          !bar.slot.endsWith("-indicator") ||
          bar.style.height !== track.style.height ||
          Math.abs(bar.style.width - track.style.width * ratio) > 0.03 ||
          Math.abs(bar.w[0] - ratio) > 0.001 ||
          bar.x[1] !== 0
        )
          throw Error("Indicator layout changed " + id);
        // The resolved numeric range avoids rounding fractional widths in geometry().
        bar.w = [ratio, 0];
        track.gauge = spec;
        groups[id] = { view, samples };
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["light", "dark"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/gauges.json", JSON.stringify(modes));
  const layouts = {};
  for (const [mode, group] of Object.entries(modes)) {
    const examples = (layouts[mode] = {});
    for (const [id, { view, samples }] of Object.entries(group)) {
      const track = view.children.find((n) => n.gauge);
      const { min, max, initial, period, increment } = track.gauge;
      examples[id] = {
        height: track.style.height,
        fraction: (initial - min) / (max - min),
      };
      if (samples)
        Object.assign(examples[id], {
          samples,
          period,
          duration: track.children[0].style.durations[0],
          step: increment / (max - min),
        });
    }
  }
  writeFileSync(
    "dist/gauges.luau",
    readFileSync("tests/gauges.luau", "utf8").replace(
      "-- EXPECTED",
      'local expected=game:GetService("HttpService"):JSONDecode([=[' +
        JSON.stringify(layouts) +
        "]=])",
    ),
  );
  return modes;
}
