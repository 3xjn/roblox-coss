import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { globals, registry, source } from "./registry.mjs";

// Only interaction drivers belong here. The real browser tree supplies children,
// text, slot names, sizes, action order and variants.
const drivers = {
  "preview-card": {
    trigger: "main button",
    open: "hover",
    root: "[data-slot=preview-card-content]",
  },
  "alert-dialog": {
    trigger: "[data-slot=alert-dialog-trigger]",
    open: "click",
    root: "[data-slot=alert-dialog-popup]",
  },
};
function inspect(el) {
  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  function rgba(value) {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = value;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  }
  function visit(node) {
    const c = getComputedStyle(node),
      px = (k) => parseFloat(c[k]) || 0;
    const children =
      node.localName === "svg"
        ? []
        : [...node.children].filter(
            (x) => getComputedStyle(x).display !== "none",
          );
    const rect = node.getBoundingClientRect();
    const slot = node.dataset.slot ?? node.localName;
    if (
      children.length &&
      [...node.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim())
    )
      throw Error("Mixed flow at " + slot);
    const style = {
      bg: rgba(c.backgroundColor),
      text: rgba(c.color),
      stroke: rgba(c.borderTopColor),
      border: px("borderTopWidth"),
      sides: ["Top", "Right", "Bottom", "Left"].map((x) =>
        px("border" + x + "Width"),
      ),
      radius: px("borderTopLeftRadius"),
      bottomRadius: px("borderBottomLeftRadius"),
      x: px("paddingLeft"),
      y: px("paddingTop"),
      pb: px("paddingBottom"),
      pr: px("paddingRight"),
      weight: px("fontWeight"),
      size: px("fontSize"),
      line: px("lineHeight"),
      textAlign: c.textAlign,
      height: rect.height,
      width: rect.width,
      minWidth: px("minWidth"),
      maxWidth: px("maxWidth"),
      gap: px("columnGap"),
      rowGap: px("rowGap"),
      align: c.alignItems,
      justify: c.justifyContent,
      display: c.display,
      direction: c.flexDirection,
      gridRows: node.computedStyleMap().get("grid-template-rows").toString(),
      durations: c.transitionDuration.split(",").map(parseFloat),
      curve: c.transitionTimingFunction,
      opacity: px("opacity"),
      scale: px("scale") || 1,
      offset: px("marginLeft"),
      left: px("left"),
      right: px("right"),
      bottom: px("borderBottomWidth"),
    };
    const unsupported = [];
    if (c.textDecorationLine !== "none")
      unsupported.push("text-decoration-line");
    let text = children.length ? "" : node.textContent.trim();
    // Preserve the browser's balanced line breaks for fixed-width text leaves.
    if (text && c.textWrapStyle === "balance" && node.childNodes.length === 1) {
      const range = document.createRange();
      const lines = [];
      let previous;
      for (const word of node.textContent.matchAll(/\S+/g)) {
        range.setStart(node.firstChild, word.index);
        range.setEnd(node.firstChild, word.index + word[0].length);
        const top = range.getBoundingClientRect().top;
        if (top !== previous) lines.push([]);
        lines.at(-1).push(word[0]);
        previous = top;
      }
      text = lines.map((line) => line.join(" ")).join("\n");
    }
    if (c.backdropFilter !== "none") unsupported.push("backdrop-filter");
    if (c.boxShadow !== "none") unsupported.push("box-shadow");
    if (getComputedStyle(node, "::before").boxShadow !== "none")
      unsupported.push("::before box-shadow");
    if (c.letterSpacing !== "normal" && px("letterSpacing"))
      unsupported.push("letter-spacing");
    return {
      disabled: node.matches(":disabled,[aria-disabled=true]"),
      slot,
      tag: node.localName,
      text,
      style,
      unsupported,
      bounds: [rect.x, rect.y, rect.width, rect.height],
      children: children.map(visit),
    };
  }
  return visit(el);
}

async function captureLiterals(page, ids, result, key) {
  await page.locator("[data-example]").last().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    fullPage: true,
    path: "dist/particles/literals-" + key + ".png",
  });
  const snap = async (el) => {
    await el.evaluate((node) => {
      for (const anim of node.getAnimations()) anim.finish();
    });
    return el.evaluate(inspect);
  };
  for (const id of ids) {
    const el = page.locator('[data-example="' + id + '"] > *');
    const control = await snap(el);
    if (control.children.length || !["button", "span"].includes(control.tag))
      throw Error("Unhandled literal " + id);
    result[id] = { control };
    if (control.tag === "button" && !control.disabled) {
      await el.hover();
      result[id].hover = await snap(el);
      await page.mouse.down();
      result[id].press = await snap(el);
      await page.mouse.up();
      await page.mouse.move(0, 0);
    }
  }
}

export async function particles(browser, faces) {
  const inventory = source();
  const examples = Object.keys(inventory.examples).filter((n) =>
    Object.keys(drivers).some((d) => n.startsWith("p-" + d + "-")),
  );
  const literals = Object.keys(inventory.examples).filter(
    (n) => inventory.examples[n].literalControl,
  );
  const all = [...examples, ...literals];
  const bundle = await build({
    tsconfigRaw: { compilerOptions: { jsx: "react-jsx" } },
    stdin: {
      contents: `import {createRoot} from "react-dom/client";
 ${all.map((n, i) => "import P" + i + ' from "@/registry/default/particles/' + n + '"').join(";\n")}
 const items={${all.map((n, i) => JSON.stringify(n) + ":P" + i).join(",")}};
 const Demo=items[window.particle];createRoot(document.querySelector("main")).render(Demo?<Demo/>:window.literals.map(id=>{const Item=items[id];return <div key={id} data-example={id} style={{padding:4}}><Item/></div>}));`,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    metafile: true,
    jsx: "automatic",
    alias: { "@/registry/default": registry },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const inputs = Object.keys(bundle.metafile.inputs).filter((x) =>
    resolve(x).startsWith(registry),
  );
  const scanner = new Scanner({});
  const candidates = scanner.scanFiles(
    inputs.map((f) => ({ content: readFileSync(f, "utf8"), extension: "tsx" })),
  );
  const tw = await compile(readFileSync(globals, "utf8"), {
    base: process.cwd(),
    onDependency() {},
  });
  const css = tw.build(candidates);
  const result = {};
  mkdirSync("dist/particles", { recursive: true });
  for (const [size, width] of [
    ["wide", 1024],
    ["compact", 390],
  ])
    for (const mode of ["dark", "light"]) {
      const key = mode + size;
      result[key] = {};
      for (const name of [...examples, "literals"]) {
        const driver =
          drivers[
            Object.keys(drivers).find((d) => name.startsWith("p-" + d + "-"))
          ];
        const page = await browser.newPage({
          viewport: { width, height: 800 },
        });
        try {
          page.setDefaultTimeout(4000);
          page.on("pageerror", (e) => console.error(name, e));
          await page.setContent(
            '<!doctype html><html class="' +
              mode +
              '"><style>' +
              faces +
              css +
              "html{--font-sans:BuilderSans;font-family:BuilderSans;background:var(--background);color:var(--foreground)}</style><main></main></html>",
          );
          await page.evaluate(
            ([n, ids]) => {
              window.particle = n;
              window.literals = ids;
            },
            [name, literals],
          );
          await page.addScriptTag({ content: bundle.outputFiles[0].text });
          if (name === "literals") {
            await captureLiterals(page, literals, result[key], key);
            continue;
          }
          const trigger = page.locator(driver.trigger);
          await trigger.waitFor();
          await page.evaluate(() => document.fonts.ready);
          const capture = async (locator) => {
            await page.evaluate(async () => {
              await new Promise(requestAnimationFrame);
              for (const a of document.getAnimations())
                if (a.effect.getTiming().iterations !== Infinity) a.finish();
            });
            return locator.evaluate(inspect);
          };
          const button = await capture(trigger);
          await trigger.hover();
          button.hot = (await capture(trigger)).style;
          if (driver.open === "click") await trigger.click();
          await page.locator(driver.root).waitFor();
          if (driver.open === "click") await page.mouse.move(width - 1, 1);
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
          });
          const popup = page.locator(driver.root);
          if (driver.open === "hover") {
            const card = await capture(popup);
            card.style.offset =
              card.bounds[1] - button.bounds[1] - button.bounds[3];
            const icons = await popup
              .locator("svg")
              .evaluateAll(async (nodes) =>
                Promise.all(
                  nodes.map(async (svg) => {
                    const canvas = document.createElement("canvas");
                    canvas.width = svg.clientWidth;
                    canvas.height = svg.clientHeight;
                    const ctx = canvas.getContext("2d");
                    const image = new Image();
                    image.src =
                      "data:image/svg+xml," +
                      encodeURIComponent(
                        new XMLSerializer().serializeToString(svg),
                      );
                    await image.decode();
                    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                    const pixels = ctx.getImageData(
                      0,
                      0,
                      canvas.width,
                      canvas.height,
                    ).data;
                    const runs = [];
                    for (let y = 0; y < canvas.height; y++)
                      for (let x = 0; x < canvas.width; ) {
                        const start = x,
                          alpha = pixels[4 * (y * canvas.width + x) + 3];
                        do {
                          x++;
                        } while (
                          x < canvas.width &&
                          pixels[4 * (y * canvas.width + x) + 3] === alpha
                        );
                        if (alpha) runs.push([start, y, x - start, alpha]);
                      }
                    if (!runs.length) throw Error("Empty SVG");
                    return runs;
                  }),
                ),
              );
            function attach(node) {
              if (node.tag === "svg") node.runs = icons.shift();
              node.children.forEach(attach);
            }
            attach(card);
            result[key][name] = { trigger: button, card };
            await page.screenshot({
              path: "dist/particles/" + name + "-" + key + ".png",
            });
            continue;
          }
          const viewport = page.locator("[data-slot$=-viewport]");
          const backdrop = page.locator("[data-slot$=-backdrop]");
          const tree = await capture(viewport);
          tree.style.anchor = await popup.evaluate((el) => {
            const v = el.parentElement,
              c = getComputedStyle(v);
            const rows = v
              .computedStyleMap()
              .get("grid-template-rows")
              .toString();
            const match = /^([\d.]+)fr auto(?: ([\d.]+)fr)?$/.exec(rows);
            if (!match) throw Error("Unsupported modal grid: " + rows);
            return (
              Number(match[1]) / (Number(match[1]) + Number(match[2] ?? 0))
            );
          });
          tree.children = tree.children.filter(
            (n) => n.slot !== "span" || n.text || n.children.length,
          );
          if (
            tree.children.length !== 1 ||
            tree.children[0].slot !== driver.root.slice(11, -1)
          )
            throw Error(
              "Unexpected viewport: " +
                JSON.stringify(tree.children.map((n) => n.slot)),
            );
          tree.children[0].style.enter = await popup.evaluate((el) => {
            el.setAttribute("data-starting-style", "");
            for (const a of el.getAnimations()) a.finish();
            const c = getComputedStyle(el);
            const res = {
              scale: parseFloat(c.scale) || 1,
              dy: parseFloat(c.translate.split(" ")[1]) || 0,
            };
            el.removeAttribute("data-starting-style");
            for (const a of el.getAnimations()) a.finish();
            return res;
          });
          const buttons = viewport.locator("button");
          const actions = [];
          function collect(n) {
            if (n.tag === "button") actions.push(n);
            n.children.forEach(collect);
          }
          collect(tree);
          if (actions.length !== 2)
            throw Error("Expected cancel and confirm actions in " + name);
          actions.at(-1).primary = true;
          for (let i = 0; i < actions.length; i++) {
            await buttons.nth(i).hover();
            actions[i].hot = (await capture(buttons.nth(i))).style;
          }
          await page.mouse.move(width - 1, 1);
          await page.screenshot({
            path: "dist/particles/" + name + "-" + key + ".png",
          });
          result[key][name] = {
            trigger: button,
            viewport: tree,
            backdrop: await capture(backdrop),
          };
        } finally {
          await page.close();
        }
      }
    }
  writeFileSync("dist/particles.json", JSON.stringify(result, null, 2));
  const report = { revision: inventory.revision, examples: {} };
  for (const name of Object.keys(inventory.examples)) {
    const modes = Object.keys(result).filter((key) => result[key][name]);
    const gaps = new Set();
    function visit(node) {
      for (const prop of node.unsupported) gaps.add(node.slot + " / " + prop);
      node.children.forEach(visit);
    }
    for (const key of modes) Object.values(result[key][name]).forEach(visit);
    report.examples[name] = {
      modes,
      unsupported: [...gaps].sort(),
      verified: false,
    };
  }
  writeFileSync("dist/coverage.json", JSON.stringify(report, null, 2));
  console.log(
    "Browser examples captured",
    all.length,
    "of",
    Object.keys(inventory.examples).length,
  );
  for (const name of all)
    if (report.examples[name].unsupported.length)
      console.warn(
        name,
        "unresolved CSS",
        report.examples[name].unsupported.join(", "),
      );
  return result;
}
