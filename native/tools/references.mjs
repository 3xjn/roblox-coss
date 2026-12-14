import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import { browserBundle, documentHTML, fonts } from "./browser.mjs";
import { source } from "./registry.mjs";

// Preserve mixed text and non-HTML children for the compiler. Bounds are
// recorded separately from layout so they can also serve as test oracles.
function snapshot() {
  const properties = [
    "display",
    "position",
    "boxSizing",
    "flexDirection",
    "flexWrap",
    "flexGrow",
    "flexShrink",
    "flexBasis",
    "alignItems",
    "alignSelf",
    "justifyContent",
    "gridTemplateColumns",
    "gridTemplateRows",
    "columnGap",
    "rowGap",
    "minWidth",
    "maxWidth",
    "minHeight",
    "maxHeight",
    "width",
    "height",
    "padding",
    "margin",
    "inset",
    "backgroundColor",
    "backgroundImage",
    "color",
    "opacity",
    "borderColor",
    "borderStyle",
    "borderWidth",
    "borderRadius",
    "fontFamily",
    "fontSize",
    "lineHeight",
    "fontWeight",
    "letterSpacing",
    "textAlign",
    "whiteSpace",
    "textWrapStyle",
    "outline",
    "boxShadow",
    "filter",
    "backdropFilter",
    "overflow",
    "transform",
    "scale",
    "translate",
    "rotate",
    "transition",
    "animation",
    "visibility",
    "pointerEvents",
    "cursor",
    "zIndex",
    "textDecoration",
    "fill",
    "stroke",
    "strokeWidth",
  ];
  function visual(style) {
    return Object.fromEntries(properties.map((key) => [key, style[key]]));
  }
  function box(r) {
    return [r.x, r.y, r.width, r.height];
  }
  function visit(n) {
    if (n.nodeType === 3) {
      if (!n.textContent.trim()) return;
      const range = document.createRange();
      range.selectNodeContents(n);
      return {
        text: n.textContent,
        lines: [...range.getClientRects()].map(box),
      };
    }
    if (n.nodeType !== 1 || ["style", "script", "link"].includes(n.localName))
      return;
    const css = getComputedStyle(n);
    const node = {
      tag: n.localName,
      attributes: Object.fromEntries(
        [...n.attributes].map((a) => [a.name, a.value]),
      ),
      bounds: box(n.getBoundingClientRect()),
      style: visual(css),
    };
    if ("value" in n) node.value = n.value;
    if ("checked" in n) node.checked = n.checked;
    if (n.localName === "svg") node.svg = n.outerHTML;
    else node.children = [...n.childNodes].map(visit).filter(Boolean);
    for (const pseudo of ["before", "after"]) {
      const style = getComputedStyle(n, "::" + pseudo);
      if (!["none", "normal"].includes(style.content))
        node[pseudo] = { content: style.content, ...visual(style) };
    }
    return node;
  }
  return {
    tree: [...document.body.children].map(visit).filter(Boolean),
    resources: [...document.images].map((img) => ({
      src: img.getAttribute("src"),
      loaded: img.naturalWidth > 0,
    })),
  };
}

const inventory = source();
const ids = Object.keys(inventory.examples);
const requested = process.argv.slice(2);
if (requested.some((id) => !ids.includes(id)))
  throw Error("Expected exact upstream example names");
const selection = requested.length ? requested : ids;
const faces = await fonts();
const { code, css } = await browserBundle(
  ids,
  `
  import {flushSync} from "react-dom";
  let root;
  window.mount=id=>{
    root?.unmount();
    const Demo=items[id];
    root=createRoot(document.querySelector("main"));
    flushSync(()=>root.render(<Demo/>));
  };
`,
);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
const out = "dist/references";
const summary = { revision: inventory.revision, modes: {} };
async function capture(mode, width) {
  const key = mode + (width < 640 ? "compact" : "wide");
  const dir = out + "/" + key;
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage({
    viewport: { width, height: 800 },
    timezoneId: "UTC",
    locale: "en-US",
    colorScheme: mode,
  });
  const results = (summary.modes[key] = {});
  let errors = [],
    blocked = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    // Never call external APIs from examples. Report unloaded media as gaps.
    await page.route("**/*", (route) => {
      blocked.push({
        type: route.request().resourceType(),
        url: route.request().url(),
      });
      return route.abort();
    });
    await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
    await page.setContent(documentHTML(mode, faces, css));
    await page.addScriptTag({ content: code });
    if (!(await page.evaluate(() => typeof window.mount === "function")))
      throw Error(errors.join("\n") || "No example entry point");
    for (const id of selection) {
      errors = [];
      blocked = [];
      try {
        await page.evaluate(async (id) => {
          window.mount(id);
          await document.fonts.ready;
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          for (const a of document.getAnimations()) {
            if (a.effect.getTiming().iterations !== Infinity) a.finish();
            else {
              a.pause();
              a.currentTime = 0;
            }
          }
        }, id);
        const tree = await page.evaluate(snapshot);
        if (
          !tree.tree.some(
            (n) =>
              (n.tag !== "main" || n.children?.length) &&
              n.bounds[2] > 0 &&
              n.bounds[3] > 0,
          )
        )
          errors.push("No rendered children");
        await writeFile(dir + "/" + id + ".json", JSON.stringify(tree));
        await page.screenshot({
          path: dir + "/" + id + ".png",
          fullPage: true,
          timeout: 8000,
        });
        results[id] = {
          errors,
          blocked,
          missingImages: new Set([
            ...blocked.filter((x) => x.type === "image").map((x) => x.url),
            ...tree.resources.filter((x) => !x.loaded).map((x) => x.src),
          ]).size,
        };
      } catch (e) {
        results[id] = { errors: [...errors, e.message] };
      }
      if (Object.keys(results).length % 100 === 0)
        console.log(key, Object.keys(results).length);
    }
  } finally {
    await page.close();
  }
}
try {
  await Promise.all(
    ["dark", "light"].flatMap((mode) =>
      [1024, 390].map((width) => capture(mode, width)),
    ),
  );
  await writeFile(
    out + (requested.length ? "/subset.json" : "/index.json"),
    JSON.stringify(summary, null, 2),
  );
  for (const [mode, items] of Object.entries(summary.modes)) {
    const failures = Object.entries(items).filter(([, v]) => v.errors.length);
    console.log(
      mode,
      Object.keys(items).length,
      "examples,",
      failures.length,
      "errors,",
      Object.values(items).filter((v) => v.missingImages).length,
      "with missing images",
    );
    if (failures.length) {
      process.exitCode = 1;
      console.error(
        failures.slice(0, 4).map(([k, v]) => [k, v.errors[0].slice(0, 140)]),
      );
    }
  }
} finally {
  await browser.close();
}
