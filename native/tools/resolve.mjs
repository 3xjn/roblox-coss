import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { chromium } from "playwright-core";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { Scanner } from "@tailwindcss/oxide";
import { resolve } from "node:path";
import { discover, probes } from "./classes.mjs";
import { particles } from "./particles.mjs";

const ui = resolve("../upstream");
const sources = (await readdir(ui)).filter((f) => f.endsWith(".tsx"));
const contents = await Promise.all(
  sources.map((file) => readFile(resolve(ui, file), "utf8")),
);
const candidates = new Scanner({}).scanFiles(
  contents.map((content) => ({ content, extension: "tsx" })),
);
if (!candidates.includes("sm:size-4"))
  throw Error("Missing Tailwind utility candidates");
// The published dark documentation theme uses 96% for both blends.
// Pin those two tokens here so the upstream snapshot stays unchanged.
const sheet = `@import "tailwindcss" source(none);
@import "../upstream/theme.css";
.dark {
  --background: color-mix(in srgb, var(--color-neutral-950) 96%, var(--color-white));
  --popover: color-mix(in srgb, var(--background) 96%, var(--color-white));
}`;
const config = { base: process.cwd(), onDependency() {} };
const inline = await discover(sheet, config);
const tw = await compile(sheet, config);
const css = tw.build([...candidates, ...inline.candidates]);
const bundle = await build({
  tsconfigRaw: { compilerOptions: { jsx: "react-jsx" } },
  entryPoints: ["tools/reference.tsx"],
  bundle: true,
  write: false,
  jsx: "automatic",
  nodePaths: [resolve("node_modules")],
  alias: {
    ui,
    "@/registry/default/ui": ui,
    "@/registry/default/hooks": ui + "/hooks",
    "@/registry/default/lib": ui + "/lib",
    "@coss/ui/lib": ui + "/lib",
    "@coss/ui/components": ui,
    react: resolve("node_modules/react"),
    "react-dom": resolve("node_modules/react-dom"),
    "@base-ui/react": resolve("node_modules/@base-ui/react"),
  },
  define: { "process.env.NODE_ENV": '"production"' },
});
// Use Studio's installed faces for text-dependent browser measurements.
let fontDir = process.env.ROBLOX_FONT_DIR;
if (!fontDir && process.env.LOCALAPPDATA) {
  const versions = resolve(process.env.LOCALAPPDATA, "Roblox/Versions");
  for (const version of await readdir(versions)) {
    const path = resolve(versions, version, "content/fonts");
    if (
      (await readdir(path).catch(() => [])).includes("BuilderSans-Medium.otf")
    ) {
      fontDir = path;
      break;
    }
  }
}
if (!fontDir)
  throw Error("Set ROBLOX_FONT_DIR to Studio's content/fonts directory");
let faces = "";
for (const [weight, name] of [
  [400, "Regular"],
  [500, "Medium"],
  [700, "Bold"],
]) {
  const bytes = await readFile(
    resolve(fontDir, "BuilderSans-" + name + ".otf"),
  );
  faces +=
    "@font-face{font-family:BuilderSans;font-weight:" +
    weight +
    ";src:url(data:font/otf;base64," +
    bytes.toString("base64") +
    ")}";
}
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const captures = await particles(browser, faces);
  const themes = {};
  for (const [name, width] of [
    ["compact", 639],
    ["wide", 640],
  ]) {
    // Base UI fixes the aligned Select height when it opens. Mount at each breakpoint.
    const page = await browser.newPage({ viewport: { width, height: 980 } });

    page.on("pageerror", console.error);
    await page.setContent(
      "<style>" +
        faces +
        css +
        'html{font-family:BuilderSans}</style><main style="width:min(512px,100%)"></main>',
    );
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.waitForSelector('[data-slot="tabs-tab"]', { timeout: 5000 });
    await page.evaluate(() => window.showToast());
    await page.waitForSelector('[data-slot="toast-title"]', { timeout: 5000 });
    await page.evaluate(() => document.fonts.ready);
    await probes(page, inline.classes);
    await page
      .locator('[data-slot="slider-thumb"]')
      .evaluate((el) => el.setAttribute("data-dragging", ""));
    for (const mode of ["light", "dark"]) {
      await page.evaluate(
        (mode) => (document.documentElement.className = mode),
        mode,
      );
      // Base UI writes measured tab geometry after a ResizeObserver pass.
      // Wait for the new layout before completing any running transitions.
      await page.waitForFunction(
        () => {
          const tab = document.querySelector(
            '[data-slot="tabs-tab"][data-active]',
          );
          const indicator = document.querySelector(
            '[data-slot="tab-indicator"]',
          );
          return (
            tab &&
            indicator &&
            indicator.offsetHeight === tab.offsetHeight &&
            Math.abs(indicator.offsetWidth - tab.offsetWidth) <= 1
          );
        },
        undefined,
        { timeout: 5000 },
      );
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame);
        for (const a of document.getAnimations())
          if (a.effect.getTiming().iterations !== Infinity) a.finish();
      });
      themes[mode + name] = await page.evaluate(() => {
        const ctx = document
          .createElement("canvas")
          .getContext("2d", { willReadFrequently: true });
        function color(value) {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = value;
          ctx.fillRect(0, 0, 1, 1);
          return Array.from(ctx.getImageData(0, 0, 1, 1).data);
        }
        const slots = {};
        function sample(name, el, pseudo) {
          if (!el) throw Error("Missing " + name);
          const c = getComputedStyle(el, pseudo);
          const px = (k) => parseFloat(c[k]) || 0;
          slots[name] = {
            bg: color(c.backgroundColor),
            text: color(c.color),
            stroke: color(c.borderTopColor),
            minWidth: px("minWidth"),
            width: px("width"),
            height: px("height"),
            radius: px("borderTopLeftRadius"),
            border: px("borderTopWidth"),
            pb: px("paddingBottom"),
            bottom: px("borderBottomWidth"),
            size: px("fontSize"),
            line: px("lineHeight"),
            weight: px("fontWeight"),
            x: px("paddingLeft"),
            y: px("paddingTop"),
            gap: px("columnGap"),
            offset: px("marginLeft"),
            left: px("left"),
            right: px("right"),
            opacity: px("opacity"),
            scale: px("scale") || 1,
            durations: c.transitionDuration.split(",").map(parseFloat),
            curve: c.transitionTimingFunction,
          };
        }
        sample("body", document.body);
        const slot = (name) =>
          document.querySelector('[data-slot="' + name + '"]');
        sample(
          "sidebarActive",
          document.querySelector(
            '[data-slot="sidebar-menu-button"][data-active="true"]',
          ),
        );
        sample("selectPanel", slot("select-list").parentElement);
        sample("autocompletePanel", slot("autocomplete-popup").parentElement);
        sample("comboboxPanel", slot("combobox-popup").parentElement);
        sample("commandTint", slot("command-dialog-popup"), "::before");
        const field = slot("command-dialog-popup").querySelector("input");
        sample(
          "commandHeader",
          field.closest('[data-slot="autocomplete-input-group"]').parentElement,
        );
        sample("commandField", field);
        sample("commandPlaceholder", field, "::placeholder");
        for (const name of ["command", "select", "autocomplete", "combobox"]) {
          const item = slot(name + "-item");
          item.setAttribute("data-highlighted", "");
          sample(name + "Highlight", item);
          item.removeAttribute("data-highlighted");
        }
        for (const row of document.querySelectorAll("[data-button]")) {
          const name = row.dataset.button.replace("-", "_");
          sample(name + "Button", row.firstElementChild);
          sample(name + "Pressed", row.lastElementChild);
        }
        for (const el of document.querySelectorAll("[data-slot]")) {
          const key = el.dataset.slot.replace(/-([a-z])/g, (_, c) =>
            c.toUpperCase(),
          );
          if (!slots[key]) sample(key, el);
        }
        for (const [name, slot, index] of [
          ["checked", "switch", 1],
          ["disabled", "switch", 2],
          ["inactive", "tabs-tab", 1],
          ["outline", "button", 1],
        ]) {
          sample(
            name,
            document.querySelectorAll('[data-slot="' + slot + '"]')[index],
          );
        }
        sample(
          "placeholder",
          document.querySelector('[data-slot="input"]'),
          "::placeholder",
        );
        sample(
          "rail",
          document.querySelector('[data-slot="slider-track"]'),
          "::before",
        );
        sample(
          "panelInner",
          document.querySelector('[data-slot="accordion-panel"]>div'),
        );
        const toast = document.querySelector(
          '[data-slot="toast-viewport"] [data-position]',
        );
        sample("toast", toast);
        sample("toastInner", toast.firstElementChild);
        sample(
          "toastText",
          document.querySelector('[data-slot="toast-title"]').parentElement,
        );
        for (const key of ["input", "textarea"]) {
          const field = document.querySelector('[data-slot="' + key + '"]');
          field.focus({ preventScroll: true });
          const box = document.querySelector(
            '[data-slot="' + key + '-control"]',
          );
          sample(key + "Focused", box);
          field.blur();
        }
        slots.utilities = Array.from(
          document.querySelector("#utility-probes").children,
          (el) => {
            sample("probe", el);
            const result = slots.probe;
            delete slots.probe;
            const c = getComputedStyle(el);
            const dim = (name) => {
              const value = el.computedStyleMap().get(name);
              if (value.toString() === "auto") return null;
              if (value.unit === "px") return [0, value.value];
              if (value.unit === "percent") return [value.value / 100, 0];
              throw Error(
                "Unsupported " + name + " " + value + " on " + el.className,
              );
            };
            return {
              ...result,
              w: dim("width"),
              h: dim("height"),
              pr: parseFloat(c.paddingRight),
              rowGap: parseFloat(c.rowGap) || 0,
              flex: c.display === "flex",
              grow: c.flexGrow === "1",
              row: c.flexDirection === "row",
              align: c.alignItems,
              justify: c.justifyContent,
              textAlign: c.textAlign,
            };
          },
        );
        return slots;
      });
    }
    if (name === "wide") {
      // The vendored Sidebar has no published component preview.
      const node = page.locator('[data-slot="sidebar-wrapper"]');
      await node.evaluate((el) => {
        Object.assign(el.style, {
          position: "fixed",
          left: "0px",
          top: "0px",
          zIndex: "1000",
          width: "fit-content",
        });
      });
      await mkdir("dist", { recursive: true });
      await node
        .locator('[data-slot="sidebar"]')
        .screenshot({ path: "dist/sidebar.png", timeout: 5000 });
    }
    await page.close();
  }
  for (const [name, s] of Object.entries(themes)) {
    if (
      !s.sliderThumb.width ||
      !s.checkbox.width ||
      s.sliderThumb.scale <= 1 ||
      !s.toast.durations[0] ||
      !s.tabsList.height ||
      !s.accordionPanel.height ||
      !s.switchThumb.width
    )
      throw Error("Missing Coss styles in " + name);
  }
  await mkdir("dist", { recursive: true });
  await writeFile("dist/classes.json", JSON.stringify(inline.classes));
  await writeFile("dist/styles.json", JSON.stringify(themes, null, 2));
  const test = await readFile("tests/parity.luau", "utf8");
  const parity = structuredClone(themes);
  for (const [mode, examples] of Object.entries(captures)) {
    const controls = (parity[mode].controls = {});
    for (const [name, { control }] of Object.entries(examples)) {
      if (!control) continue;
      const { width, height, bg, opacity } = control.style;
      controls[name] = {
        width,
        height,
        bg,
        opacity,
        disabled: control.disabled,
        text: control.text,
      };
    }
  }
  await writeFile(
    "dist/parity.luau",
    test.replace(
      "\n",
      '\nlocal browser=game:GetService("HttpService"):JSONDecode([=[' +
        JSON.stringify(parity, (key, value) =>
          value?.durations
            ? {
                height: value.height,
                width: value.width,
                bg: value.bg,
                x: value.x,
              }
            : value,
        ) +
        "]=])\n",
    ),
  );
} finally {
  await browser.close();
}
