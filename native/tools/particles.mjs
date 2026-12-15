import { writeFileSync, mkdirSync } from "node:fs";

import { captureCache } from "./capture-cache.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { captureAutocomplete } from "./autocomplete.mjs";
import { captureSelects } from "./selects.mjs";
import { captureCommands } from "./commands.mjs";
import { captureRoutes } from "./routes.mjs";
import { captureJoined } from "./joined.mjs";
import { captureNumbers } from "./numbers.mjs";
import { captureOTP } from "./otp.mjs";
import { captureToasts } from "./toasts.mjs";
import { captureSchedules } from "./schedules.mjs";
import { captureCalendars } from "./calendars.mjs";
import { captureActions } from "./actions.mjs";
import { captureCards } from "./cards.mjs";
import { captureFlights } from "./flights.mjs";
import { captureContent } from "./content.mjs";
import { captureGauges } from "./gauges.mjs";
import { captureSliders } from "./sliders.mjs";
import { captureChecks } from "./check-groups.mjs";
import { captureRadios } from "./radios.mjs";
import { captureGroups } from "./toggle-groups.mjs";
import { captureBinary } from "./binary.mjs";
import { textLayouts } from "./wrapping.mjs";
import { captureDisclosures } from "./disclosures.mjs";
import { captureFields } from "./fields.mjs";
import { geometry, settle, captureTabs } from "./tabs.mjs";

// Only interaction drivers belong here. The real browser tree supplies children,
// text, slot names, sizes, action order and variants.
const drivers = {
  drawer: {
    trigger: "[data-slot=drawer-trigger]",
    root: "[data-slot=drawer-popup]",
    open: "click",
    examples: [1, 2, 3, 4, 5, 6, 9, 10, 11].map((i) => "p-drawer-" + i),
  },
  sheet: {
    trigger: "[data-slot=sheet-trigger]",
    open: "click",
    root: "[data-slot=sheet-popup]",
  },
  dialog: {
    trigger: "[data-slot=dialog-trigger]",
    open: "click",
    root: "[data-slot=dialog-popup]",
    examples: ["p-dialog-1", "p-dialog-5", "p-dialog-6"],
  },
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
export function inspect(el) {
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
    const style = {
      z: px("zIndex"),
      edge: ["Top", "Right", "Bottom", "Left"].map((k) =>
        rgba(c["border" + k + "Color"]),
      ),
      bg: rgba(c.backgroundColor),
      backgroundClip: c.backgroundClip,
      text: rgba(c.color),
      stroke: rgba(c.borderTopColor),
      border: px("borderTopWidth"),
      sides: ["Top", "Right", "Bottom", "Left"].map((x) =>
        px("border" + x + "Width"),
      ),
      radius: px("borderTopLeftRadius"),
      bottomRadius: px("borderBottomLeftRadius"),
      corners: ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((k) =>
        px("border" + k + "Radius"),
      ),
      x: px("paddingLeft"),
      y: px("paddingTop"),
      pb: px("paddingBottom"),
      pr: px("paddingRight"),
      weight: px("fontWeight"),
      ...(c.fontFamily.includes("monospace") ? { monospace: true } : {}),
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
      delays: c.transitionDelay.split(",").map(parseFloat),
      curve: c.transitionTimingFunction,
      opacity: px("opacity"),
      rotation: px("rotate"),
      scale: px("scale") || 1,
      offset: px("marginLeft"),
      left: px("left"),
      right: px("right"),
      bottom: px("borderBottomWidth"),
    };
    const unsupported = [];
    if (slot === "drawer-bar") {
      const bar = getComputedStyle(node, "::before");
      style.handle = {
        width: parseFloat(bar.width),
        height: parseFloat(bar.height),
        bg: rgba(bar.backgroundColor),
        radius:
          parseFloat(bar.borderTopLeftRadius) ||
          Math.min(parseFloat(bar.width), parseFloat(bar.height)) / 2,
      };
    }
    if (slot === "separator")
      style.before = rgba(getComputedStyle(node, "::before").backgroundColor);
    if (slot === "composer-input" && node.isContentEditable) {
      style.editor = {
        placeholder: node.dataset.placeholder,
        value: "",
        readOnly: false,
        disabled: false,
        multi: true,
        hint: rgba(getComputedStyle(node, "::before").color),
      };
    }
    if (node.matches("input,textarea")) {
      style.editor = {
        placeholder: node.placeholder,
        value: node.value,
        readOnly: node.readOnly,
        disabled: node.disabled,
        multi: node.localName === "textarea",
        hint: rgba(getComputedStyle(node, "::placeholder").color),
      };
      if (c.fieldSizing === "content" && style.editor.multi)
        unsupported.push("content auto-growth");
      if (style.editor.multi && c.resize !== "none")
        unsupported.push("resize handle");
      if (node.readOnly) unsupported.push("read-only selection");
    }
    const rings = [
      ...c.boxShadow.matchAll(
        /(rgba?\([^)]+\)|color\([^)]+\)|oklab\([^)]+\)|oklch\([^)]+\)) 0px 0px 0px ([1-9][\d.]*)px/g,
      ),
    ];
    const ring = rings.at(-1);
    if (rings.length > 1) style.ringOffset = Number(rings.at(-2)[2]);
    if (ring) style.ring = { color: rgba(ring[1]), width: Number(ring[2]) };
    for (const pseudo of ["::before", "::after"]) {
      const ps = getComputedStyle(node, pseudo);
      if (
        !["none", "normal"].includes(ps.content) &&
        (ps.animationName !== "none" ||
          parseFloat(ps.borderLeftWidth) ||
          ps.backgroundColor !== "rgba(0, 0, 0, 0)")
      )
        unsupported.push(pseudo + " decoration");
    }
    if (c.textDecorationLine !== "none") {
      unsupported.push("text-decoration-line");
      if (c.textDecorationLine === "line-through")
        style.strikeColor = rgba(c.textDecorationColor);
    }
    if (node.matches("td [aria-hidden=true]:empty") && c.display === "flex") {
      const dot = getComputedStyle(node, "::before"),
        dash = getComputedStyle(node, "::after");
      if (dash.borderTopStyle === "dashed" && dot.borderTopStyle === "solid") {
        style.connector = {
          diameter: parseFloat(dot.width),
          border: parseFloat(dot.borderTopWidth),
          reverse: Number(dot.order) > Number(dash.order),
          length: parseFloat(dash.width),
          thickness: parseFloat(dash.borderTopWidth),
          dot: rgba(dot.borderTopColor),
          dash: rgba(dash.borderTopColor),
        };
      }
    }
    function measuredText(parts) {
      const range = document.createRange();
      let previous;
      const lines = [""];
      for (const part of parts) {
        let start = 0;
        for (const word of part.textContent.matchAll(/[^\s-]+-?|-+/g)) {
          range.setStart(part, word.index);
          range.setEnd(part, word.index + word[0].length);
          const top = range.getBoundingClientRect().top;
          if (previous !== undefined && top !== previous) {
            lines[lines.length - 1] += part.textContent.slice(
              start,
              word.index,
            );
            lines.push("");
            start = word.index;
          }
          previous = top;
        }
        lines[lines.length - 1] += part.textContent.slice(start);
      }
      return lines.map((s) => s.trim().replace(/\s+/g, " ")).join("\n");
    }
    let text = children.length ? "" : node.textContent.trim();
    // Preserve the browser's balanced line breaks for fixed-width text leaves.
    if (
      text &&
      (c.textWrapStyle === "balance" ||
        node.hasAttribute("data-measure-lines")) &&
      [...node.childNodes].every((c) => c.nodeType === 3)
    ) {
      text = measuredText(node.childNodes);
    }
    if (c.backdropFilter !== "none") unsupported.push("backdrop-filter");
    if (c.boxShadow !== "none") unsupported.push("box-shadow");
    const before = getComputedStyle(node, "::before");
    if (slot === "slider-track")
      style.rail = {
        bg: rgba(before.backgroundColor),
        radius: parseFloat(before.borderTopLeftRadius),
        insets: ["top", "right", "bottom", "left"].map((k) =>
          parseFloat(before[k]),
        ),
      };
    if (slot === "radio-indicator")
      style.dot = {
        width: parseFloat(before.width),
        height: parseFloat(before.height),
        bg: rgba(before.backgroundColor),
        radius: parseFloat(before.borderTopLeftRadius),
      };
    if (before.display !== "none" && before.boxShadow !== "none") {
      // A zero-blur shadow offset by one pixel on a padding-box pseudo
      // element exposes one stripe over the border. Preserve its CSS color.
      const rim = before.boxShadow.match(
        /(rgba?\([^)]+\)|color\([^)]+\)|oklab\([^)]+\)|oklch\([^)]+\)) 0px (-?1)px 0px 0px$/,
      );
      if (
        rim &&
        before.left === "0px" &&
        before.right === "0px" &&
        before.top === "0px" &&
        before.bottom === "0px"
      ) {
        const top = Number(rim[2]) < 0;
        const [a, b] = top ? style.corners : style.corners.slice(2).reverse();
        style.rim = { color: rgba(rim[1]), top, left: a, right: b };
      }
      unsupported.push("::before box-shadow");
    }
    // Inset shadows begin at the padding edge. Only a single vertical
    // pixel with no blur or spread can use the same native strip.
    const inset = c.boxShadow.match(
      /((?:rgba?|color|oklab|oklch)\([^)]+\)) 0px (-?1)px 0px 0px inset(?:,|$)/,
    );
    if (inset && !style.rim) {
      const top = Number(inset[2]) > 0;
      const [left, right] = top
        ? style.corners
        : style.corners.slice(2).reverse();
      style.rim = {
        color: rgba(inset[1]),
        top,
        left,
        right,
        inset: style.sides[top ? 0 : 2],
      };
    }
    if (c.letterSpacing !== "normal" && px("letterSpacing"))
      unsupported.push("letter-spacing");
    return {
      ...(node.classList.contains("sr-only") ? { screenReaderOnly: true } : {}),
      disabled: node.matches(":disabled,[aria-disabled=true]"),
      role: node.getAttribute("role"),
      slot,
      tag: node.localName,
      text,
      style,
      unsupported,
      bounds: [rect.x, rect.y, rect.width, rect.height],
      children: !children.length
        ? []
        : [...node.childNodes].flatMap((child) => {
            if (children.includes(child)) return [visit(child)];
            if (child.nodeType !== 3 || !child.textContent.trim()) return [];
            const range = document.createRange();
            range.selectNodeContents(child);
            const r = range.getBoundingClientRect();
            return [
              {
                slot: "text",
                tag: "#text",
                text: node.hasAttribute("data-measure-lines")
                  ? measuredText([child])
                  : child.textContent.trim(),
                children: [],
                unsupported: [],
                bounds: [r.x, r.y, r.width, r.height],
                style: {
                  ...style,
                  width: r.width,
                  height: r.height,
                  bg: [0, 0, 0, 0],
                  border: 0,
                  sides: [0, 0, 0, 0],
                  radius: 0,
                  bottomRadius: 0,
                  x: 0,
                  y: 0,
                  pr: 0,
                  pb: 0,
                  display: "inline",
                },
              },
            ];
          }),
    };
  }
  return visit(el);
}

export async function attachIcons(
  popup,
  card,
  selector = "svg",
  shortcuts = false,
) {
  if (shortcuts) selector += ",kbd";
  const icons = await popup.locator(selector).evaluateAll(async (nodes) =>
    Promise.all(
      nodes.map(async (svg) => {
        const canvas = document.createElement("canvas");
        canvas.width = svg.clientWidth;
        canvas.height = svg.clientHeight;
        const ctx = canvas.getContext("2d");
        if (svg.localName === "kbd") {
          // BuilderSans lacks the erase-left glyph in Roblox. Keep short
          // key chords in one mask so the fallback glyph keeps its advance.
          if (!svg.textContent.includes("⌫")) return null;
          const style = getComputedStyle(svg);
          ctx.font =
            style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(svg.textContent, canvas.width / 2, canvas.height / 2);
        } else {
          const image = new Image();
          // The SVG's intrinsic attributes can differ from its CSS viewport.
          // Give the decoder the layout box so preserveAspectRatio letterboxes
          // a square icon inside a taller line box instead of stretching it.
          const copy = svg.cloneNode(true);
          copy.setAttribute("width", String(canvas.width));
          copy.setAttribute("height", String(canvas.height));
          image.src =
            "data:image/svg+xml," +
            encodeURIComponent(new XMLSerializer().serializeToString(copy));
          await image.decode();
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        }
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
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
    if (node.tag === "svg" || (shortcuts && node.tag === "kbd")) {
      const mask = icons.shift();
      if (mask) node.runs = mask;
    }
    node.children.forEach(attach);
  }
  attach(card);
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
      for (const anim of node.getAnimations({ subtree: true })) {
        if (anim.effect.getTiming().iterations !== Infinity) anim.finish();
      }
    });
    return el.evaluate(inspect);
  };
  for (const id of ids) {
    const el = page.locator('[data-example="' + id + '"] > *');
    const control = await snap(el);
    if (!["button", "span"].includes(control.tag))
      throw Error("Unhandled literal " + id);
    if (control.children.length) await attachIcons(el, control);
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

async function captureDialogForm(page, popup, tree, buttons, actions, capture) {
  const surface = tree.children[0];
  await attachIcons(popup, surface);
  const form = surface.children.find((n) => n.tag === "form");
  if (form?.style.display !== "contents")
    throw Error("Expected transparent form");
  const panel = popup.locator("[data-slot$=-panel]");
  const inputs = panel.locator("input");
  form.initialFocus = await inputs.evaluateAll((ns) =>
    ns.indexOf(document.activeElement),
  );
  await page.evaluate(() => document.activeElement.blur());
  const views = [];
  for (let i = 0; i <= (await inputs.count()); i++) {
    if (i) await inputs.nth(i - 1).focus();
    await settle(page);
    const view = await capture(panel);
    await popup.evaluate(
      (el) => (el.style.width = el.getBoundingClientRect().width - 48 + "px"),
    );
    const narrow = await capture(panel);
    await popup.evaluate((el) => el.style.removeProperty("width"));
    geometry(view, narrow, view.bounds, narrow.bounds);
    let index = 0;
    function prepare(n) {
      if (n.tag === "label") n.editorIndex = index;
      if (n.style.editor) {
        n.editorIndex = index++;
        n.text = "";
      }
      n.children.forEach(prepare);
    }
    prepare(view);
    if (index !== (await inputs.count()))
      throw Error("Unexpected dialog fields");
    views.push(view);
  }
  await page.evaluate(() => document.activeElement.blur());
  const [scroll, footer] = form.children;
  if (
    scroll.children[0].children[0].style.height !== views[0].style.height ||
    !footer.slot.endsWith("-footer")
  )
    throw Error("Unsupported scrolling form");
  form.views = views;
  const close = surface.children.find((n) => n.tag === "button");
  if (close) {
    close.style.closeOffset = [
      surface.bounds[0] + surface.bounds[2] - close.bounds[0] - close.bounds[2],
      close.bounds[1] - surface.bounds[1],
    ];
  }
  if (actions.length !== (close ? 3 : 2))
    throw Error("Unexpected form actions");
  for (const [i, action] of actions.entries()) {
    const type = await buttons
      .nth(i)
      .evaluate((el) => (el.form ? el.type : null));
    action.submit = type === "submit";
    if (type === "button" && action.slot === "button") action.passive = true;
  }
}

// These upstream examples prevent submission without closing the popup.
// Verify this with an edited value before emitting a local submit action.
async function checkDialogSubmit(popup, buttons, actions, page) {
  const submit = actions.findIndex((n) => n.submit || n.passive);
  if (submit < 0) throw Error("Missing dialog submit");
  const input = popup.locator("input").first();
  await input.fill("Edited profile");
  await buttons.nth(submit).click();
  await settle(page);
  if (
    !(await popup.isVisible()) ||
    (await input.inputValue()) !== "Edited profile"
  )
    throw Error("Unsupported dialog submit behavior");
}

// Read placement from the CSS grid or flex container. Measure the width
// subtraction below max-width, including the inset variant's outer padding.
// Resolve the initial visible extent and the expanded position from Base UI.
async function captureSnap(page, popup, backdrop) {
  const offset = () =>
    popup.evaluate((el) =>
      parseFloat(el.style.getPropertyValue("--drawer-snap-point-offset")),
    );
  if (!((await offset()) > 0)) return;
  const { width, height } = page.viewportSize();
  async function measure() {
    await page.waitForTimeout(550);
    const box = await popup.boundingBox();
    const peek = page.viewportSize().height - box.y;
    if (Math.abs(box.height - peek - (await offset())) > 0.5)
      throw Error("Unsupported drawer snap geometry");
    return peek;
  }
  const peek = await measure();
  const opacity = await backdrop.evaluate((el) =>
    Number(getComputedStyle(el).opacity),
  );
  await page.setViewportSize({ width, height: height + 100 });
  if ((await measure()) !== peek)
    throw Error("Unsupported relative drawer snap point");
  await page.setViewportSize({ width, height });
  await measure();
  const bar = await popup.locator("[data-slot=drawer-bar]").boundingBox();
  await page.mouse.move(width / 2, bar.y + bar.height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2, 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(550);
  if ((await offset()) !== 0) throw Error("Expected full drawer snap point");
  await page.mouse.move(width - 1, 1);
  return { peek, opacity };
}

async function captureDock(popup, tree, docked) {
  const v = tree.style,
    s = tree.children[0].style;
  const viewport = popup.locator("[data-slot=scroll-area-viewport]");
  if (await viewport.count()) {
    s.scrollFade = await viewport.evaluate((el) => {
      const style = getComputedStyle(el);
      if (style.maskImage === "none") return 0;
      const size = style.getPropertyValue("--fade-size").trim();
      if (!size.endsWith("rem")) throw Error("Unsupported scroll fade " + size);
      return (
        parseFloat(size) *
        parseFloat(getComputedStyle(document.documentElement).fontSize)
      );
    });
  }
  if (!docked) {
    s.fillHeight = s.height === v.height - v.y - v.pb;
    if (!s.fillHeight) throw Error("Unsupported dialog scroll height");
    return;
  }
  if (v.display === "flex") {
    if (
      !["flow-start", "flow-end", "flex-start", "flex-end"].includes(v.justify)
    )
      throw Error("Unknown sheet alignment");
    v.anchor = 0;
    v.anchorX = v.justify.endsWith("end") ? 1 : 0;
    s.fillHeight = true;
    s.gutter = await popup.evaluate((el) => {
      const host = el.parentElement;
      const original = host.style.width;
      host.style.width = getComputedStyle(el).maxWidth;
      const c = getComputedStyle(host);
      const gap =
        host.clientWidth -
        parseFloat(c.paddingLeft) -
        parseFloat(c.paddingRight) -
        el.getBoundingClientRect().width;
      host.style.width = original;
      return gap;
    });
    if (s.width !== Math.min(s.maxWidth, v.width - v.x - v.pr - s.gutter))
      throw Error("Nonlinear sheet width");
  } else if (
    v.display === "grid" &&
    ["auto 1fr", "1fr auto"].includes(v.gridRows)
  ) {
    v.anchor = v.gridRows === "auto 1fr" ? 0 : 1;
  } else throw Error("Unknown sheet viewport");
}

export async function captureParticles(browser, faces, inventory) {
  const examples = Object.keys(inventory.examples).filter((n) =>
    Object.entries(drivers).some(
      ([d, driver]) =>
        driver.examples?.includes(n) ?? n.startsWith("p-" + d + "-"),
    ),
  );
  const literals = Object.keys(inventory.examples).filter(
    (n) => inventory.examples[n].literalControl,
  );
  const all = [...examples, ...literals];
  const { css, code } = await browserBundle(
    all,
    ` const Demo=items[window.particle];createRoot(document.querySelector("main")).render(Demo?<Demo/>:window.literals.map(id=>{const Item=items[id];return <div key={id} data-example={id} style={{padding:4}}><Item/></div>}));`,
  );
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
          await page.setContent(documentHTML(mode, faces, css));
          await page.evaluate(
            ([n, ids]) => {
              window.particle = n;
              window.literals = ids;
            },
            [name, literals],
          );
          await page.addScriptTag({ content: code });
          if (name === "literals") {
            if (literals.length)
              await captureLiterals(page, literals, result[key], key);
            continue;
          }
          const triggers = page.locator(driver.trigger);
          await triggers.first().waitFor();
          await page.evaluate(() => document.fonts.ready);
          const capture = async (locator) => {
            await page.evaluate(async () => {
              await new Promise(requestAnimationFrame);
              for (const a of document.getAnimations())
                if (a.effect.getTiming().iterations !== Infinity) a.finish();
            });
            return locator.evaluate(inspect);
          };
          const entries = await triggers.all();
          const grouped = entries.length > 1;
          if (grouped)
            result[key][name] = {
              group: await capture(page.locator("main > *")),
              branches: [],
            };
          for (const [index, trigger] of entries.entries()) {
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
              await attachIcons(popup, card);
              result[key][name] = { trigger: button, card };
              await page.screenshot({
                path: "dist/particles/" + name + "-" + key + ".png",
              });
              continue;
            }
            const viewport = page.locator(
              driver.root.replace("-popup]", "-viewport]"),
            );
            const backdrop = page.locator("[data-slot$=-backdrop]");
            const snap =
              driver === drivers.drawer
                ? await captureSnap(page, popup, backdrop)
                : undefined;
            const tree = await capture(viewport);
            const docked =
              driver === drivers.sheet || driver === drivers.drawer;
            if (!docked)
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
            const scrollDialog =
              !docked &&
              (await popup.locator("[data-slot=dialog-panel]").count()) &&
              !(await popup.locator("form").count());
            if (docked || scrollDialog) {
              await captureDock(popup, tree, docked);
              if (snap) tree.children[0].style.snap = snap;
              else if (name === "p-drawer-9")
                throw Error("Missing initial drawer snap point");
              const paragraphs = popup.locator(
                "[data-slot$=-description], [data-slot$=-panel] p:not(:has(strong)), [data-slot$=-panel] p > strong, [data-slot$=-panel] li",
              );
              const tables = await paragraphs.evaluateAll(textLayouts);
              function layout(n) {
                if (
                  n.slot.endsWith("-panel") &&
                  n.children.length === 1 &&
                  n.children[0].tag === "nav"
                ) {
                  const [x, , w] = n.children[0].bounds;
                  n.style.x = x - n.bounds[0];
                  n.style.pr = n.bounds[2] - n.style.x - w;
                }
                if (
                  n.tag === "p" &&
                  n.children.length === 1 &&
                  n.children[0].tag === "strong"
                ) {
                  const strong = n.children[0];
                  n.text = strong.text;
                  n.children = [];
                  n.style = {
                    ...strong.style,
                    width: n.style.width,
                    height: n.style.height,
                  };
                }
                if (n.tag === "p" || n.tag === "li") {
                  const p = n;
                  // Use UTF-8 byte offsets for Luau string.sub.
                  p.style.breaks = tables.shift().map(([min, height, text]) => {
                    let start = 0;
                    const offsets = [];
                    for (const line of text.split("\n")) {
                      if (!p.text.startsWith(line, start))
                        throw Error("Unmatched paragraph break");
                      start += line.length;
                      if (start === p.text.length) break;
                      const boundary =
                        Buffer.byteLength(p.text.slice(0, start)) + 1;
                      // Positive replaces a space. Negative inserts a break without consuming a byte.
                      if (p.text[start] === " ") {
                        offsets.push(boundary);
                        start++;
                      } else offsets.push(-boundary);
                    }
                    if (start !== p.text.length)
                      throw Error("Truncated paragraph");
                    return [min, height, ...offsets];
                  });
                } else n.children.forEach(layout);
              }
              layout(tree);
              if (tables.length) throw Error("Unmatched paragraph");
            }
            tree.children[0].style.enter = await popup.evaluate((el) => {
              el.setAttribute("data-starting-style", "");
              for (const a of el.getAnimations()) a.finish();
              const c = getComputedStyle(el);
              const transform = new DOMMatrixReadOnly(
                c.transform === "none" ? undefined : c.transform,
              );
              const res = {
                scale: parseFloat(c.scale) || 1,
                dx: parseFloat(c.translate) || 0,
                dy: parseFloat(c.translate.split(" ")[1]) || 0,
              };
              if (el.dataset.slot === "drawer-popup") {
                const { width, height } = el.getBoundingClientRect();
                const x = Math.sign(transform.m41),
                  y = Math.sign(transform.m42);
                if (Math.abs(x) + Math.abs(y) !== 1)
                  throw Error("Expected axis-aligned drawer transform");
                res.slide = [
                  x,
                  y,
                  Math.round(transform.m41 - x * width),
                  Math.round(transform.m42 - y * height),
                ];
              }
              el.removeAttribute("data-starting-style");
              for (const a of el.getAnimations()) a.finish();
              return res;
            });
            const buttons = viewport.locator("button, a[data-slot$=-close]");
            const actions = [];
            function collect(n) {
              if (
                n.tag === "button" ||
                (n.tag === "a" && n.slot.endsWith("-close"))
              )
                actions.push(n);
              n.children.forEach(collect);
            }
            collect(tree);
            const hasForm = tree.children[0].children.some(
              (n) => n.tag === "form",
            );
            if (hasForm) {
              await captureDialogForm(
                page,
                popup,
                tree,
                buttons,
                actions,
                capture,
              );
            } else if (driver === drivers.drawer) {
              const surface = tree.children[0];
              const area = surface.children.find(
                (n) => n.children[0]?.slot === "scroll-area-viewport",
              );
              if (
                area &&
                area.children[0].children[0].style.height > area.style.height
              ) {
                if (
                  surface.style.height !==
                  tree.style.height - tree.style.y - tree.style.pb
                )
                  throw Error("Unexpected drawer overflow");
                surface.style.fillHeight = true;
              }
              for (const action of actions) {
                if (action.slot === "drawer-close") continue;
                if (action.children[0]?.tag !== "svg")
                  throw Error("Unsupported Drawer action");
                await attachIcons(popup, surface);
                action.style.closeOffset = [
                  surface.bounds[0] +
                    surface.bounds[2] -
                    action.bounds[0] -
                    action.bounds[2],
                  action.bounds[1] - surface.bounds[1],
                ];
              }
            } else if (scrollDialog) {
              if (
                actions.length !== 2 ||
                actions[0].slot !== "dialog-close" ||
                actions[1].slot !== "button"
              )
                throw Error("Unexpected terms actions");
              actions[1].passive = true;
            } else if (driver === drivers.sheet) {
              if (actions.length) throw Error("Unhandled Sheet action");
            } else if (actions.length !== 2)
              throw Error("Expected cancel and confirm actions in " + name);
            if (driver === drivers["alert-dialog"])
              actions.at(-1).primary = true;
            for (let i = 0; i < actions.length; i++) {
              await buttons.nth(i).hover();
              actions[i].hot = (await capture(buttons.nth(i))).style;
            }
            await page.mouse.move(width - 1, 1);
            if (hasForm) {
              const form = tree.children[0].children.find(
                (n) => n.tag === "form",
              );
              if (form.initialFocus >= 0)
                await popup.locator("input").nth(form.initialFocus).focus();
              await settle(page);
            }
            await page.screenshot({
              path:
                "dist/particles/" +
                name +
                (grouped ? "-" + index : "") +
                "-" +
                key +
                ".png",
            });
            const branch = {
              trigger: button,
              viewport: tree,
              backdrop: await capture(backdrop),
            };
            if (hasForm) await checkDialogSubmit(popup, buttons, actions, page);
            if (grouped) {
              result[key][name].branches.push(branch);
              await page.keyboard.press("Escape");
              await popup.waitFor({ state: "detached" });
            } else result[key][name] = branch;
          }
        } finally {
          await page.close();
        }
      }
    }
  return result;
}
export async function particles(browser, faces, inventory) {
  const cache = captureCache(
    browser,
    faces,
    inventory,
    process.argv.includes("--reuse-captures"),
  );
  const run = (name, driver, ...args) =>
    cache.run(name, () =>
      driver(browser, faces, inventory, inspect, attachIcons, ...args),
    );
  const result = await cache.run("particles", async () => {
    const data = await captureParticles(browser, faces, inventory);
    writeFileSync("dist/particles.json", JSON.stringify(data, null, 2));
    return data;
  });
  const actions = await run("actions", captureActions);
  const completions = await run("autocomplete", captureAutocomplete);
  const combos = await run("combobox", captureAutocomplete, "combobox");
  const selects = await run("selects", captureSelects);
  const commands = await run("commands", captureCommands);
  const content = await run("content", captureContent);
  const flights = await run("flights", captureFlights);
  const gauges = await run("gauges", captureGauges);
  const sliders = await run("sliders", captureSliders);
  const checks = await run("check-groups", captureChecks);
  const radios = await run("radios", captureRadios);
  const groups = await run("toggle-groups", captureGroups);
  const binary = await run("binary", captureBinary);
  const disclosures = await run("disclosures", captureDisclosures);
  const routes = await run("routes", captureRoutes);
  const joined = await run("joined", captureJoined);
  const numbers = await run("numbers", captureNumbers);
  const otp = await run("otp", captureOTP);
  const cards = await run("cards", captureCards);
  const fields = await run("fields", captureFields);
  const toasts = await run("toasts", captureToasts);
  const schedules = await run("schedules", captureSchedules);
  const calendars = await run("calendars", captureCalendars);
  const selections = await run("tabs", captureTabs);
  for (const mode of Object.keys(completions))
    Object.assign(completions[mode], combos[mode]);
  console.log("Reused captures:", cache.hits.length, cache.hits.join(", "));
  const report = { revision: inventory.revision, examples: {} };
  for (const name of Object.keys(inventory.examples)) {
    const modes = Object.keys(result).filter(
      (key) =>
        toasts[key][name] ||
        schedules.views[key][name] ||
        calendars[key][name] ||
        actions[key][name] ||
        result[key][name] ||
        selections[key][name] ||
        routes[key][name] ||
        joined[key][name] ||
        numbers[key][name] ||
        otp[key][name] ||
        cards[key][name] ||
        fields[key][name] ||
        disclosures[key][name] ||
        binary[key][name] ||
        groups[key][name] ||
        radios[key][name] ||
        completions[key][name] ||
        selects[key][name] ||
        commands[key][name] ||
        flights[key][name] ||
        content[key][name] ||
        gauges[key][name] ||
        sliders[key][name] ||
        checks[key][name],
    );
    const gaps = new Set();
    function visit(node) {
      if (node.tip) visit(node.tip);
      if (node.hint)
        gaps.add(
          "tooltip / native text, popup transition, collision padding and hover grace area",
        );
      if (node.embedded) {
        for (const part of Object.values(node.embedded).flat())
          if (part?.style) visit(part);
        gaps.add(
          "select / embedded focus ring and viewport collision handling",
        );
      }
      for (const prop of node.unsupported) gaps.add(node.slot + " / " + prop);
      node.children.forEach(visit);
    }
    for (const key of modes) {
      if (toasts[key][name]) {
        for (const { button, views, anchor } of toasts[key][name].buttons) {
          if (anchor?.tip) visit(anchor.tip);
          if (anchor?.busy) visit(anchor.busy);
          if (anchor?.copy)
            gaps.add(
              "clipboard / Player uses selectable text unless a copy adapter confirms success",
            );
          visit(button);
          for (const view of views) visit(view.box);
        }
        gaps.add(
          "toast / native text, shadows, narrow wrapping, swipe, focus and replay transitions",
        );
      } else if (schedules.views[key][name]) {
        const week = schedules.views[key][name];
        visit(week);
        Object.values(week.popups).forEach(visit);
        gaps.add(
          "schedule / tooltips, switch motion, focus, grouped borders, popup shadows and native text metrics",
        );
      } else if (calendars[key][name]) {
        const g = calendars[key][name];
        for (const n of [
          ...g.arrows,
          ...g.heads,
          g.title,
          ...g.samples.map((s) => s.n),
        ])
          visit(n);
        if (g.picker) {
          const { layout, ...parts } = g.picker;
          Object.values(parts).forEach(visit);
          gaps.add(
            "date picker / native collision handling, focus and popup transitions",
          );
        }
        if (g.number) visit(g.number);
        if (g.reset) visit(g.reset);
        g.presets?.forEach(visit);
        if (g.field) {
          visit(g.field.base);
          visit(g.field.focus);
          gaps.add(
            "calendar / native text entry instead of browser date and time segments",
          );
        }
        gaps.add(
          "calendar / native font metrics, keyboard focus and CSS transitions",
        );
      } else if (actions[key][name]) {
        actions[key][name].views.forEach(visit);
        if (actions[key][name].kind === "copy")
          gaps.add(
            "clipboard / selectable text unless a host confirms the write",
          );
        gaps.add(
          "actions / focus ring, native text, shadow and paint transition",
        );
        if (name === "p-button-28")
          gaps.add("avatar / external image uses initials fallback");
      } else if (completions[key][name]) {
        const g = completions[key][name];
        for (const n of Object.values(g)) if (n?.style) visit(n);
        for (const group of g.groups) {
          if (group.heading) visit(group.heading);
          group.rows.forEach(visit);
        }
        gaps.add(
          (g.spec.combo ? "combobox" : "autocomplete") +
            " / 256px sample, native text metrics, Unicode matching, scrollbar and collision handling",
        );
        if (g.pieces) g.pieces.forEach(visit);
        if (g.team)
          gaps.add(
            "combobox / external avatar photos use upstream initials fallback",
          );
        if (g.spec.multiple)
          gaps.add("combobox / multi-select keyboard traversal");
        if (g.spec.zones)
          gaps.add("combobox / timezone offsets fixed at capture date");
        if (g.spec.kind === "address")
          gaps.add("autocomplete / upstream sample addresses only");
      } else if (selects[key][name]) {
        const g = selects[key][name];
        for (const n of Object.values(g).flat()) if (n?.style) visit(n);
        gaps.add(
          "select / 256px sample container, focus ring, native text metrics and viewport collision handling",
        );
        if (g.zones)
          gaps.add(
            "select / browser timezone list and offsets fixed at build time",
          );
        if (["p-select-19", "p-select-20"].includes(name))
          gaps.add(
            "select / remote avatar images use upstream initials fallback",
          );
        if (name === "p-select-17") gaps.add("select / platform flag emoji");
      } else if (commands[key][name]) {
        Object.values(commands[key][name]).flat().forEach(visit);
        if (commands[key][name].reply)
          gaps.add(
            "command / long queries, skeleton animation, web links, error state and response widths below 240px",
          );
        gaps.add(
          "command / backdrop blur, transition, native text, scrollbar and Unicode search",
        );
      } else if (cards[key][name]) {
        const { layouts, select } = cards[key][name];
        layouts.flat().forEach(visit);
        if (select) {
          for (const part of Object.values(select).flat())
            if (part?.style) visit(part);
          gaps.add("card / native text editing, select collision and focus");
        }
        gaps.add(
          "card / native text, button transitions and small container wrapping",
        );
      } else if (flights[key][name]) {
        const f = flights[key][name];
        visit(f.view);
        f.footer.forEach(visit);
        f.records.forEach(visit);
        for (const n of Object.values(f.select).flat()) if (n?.style) visit(n);
        gaps.add(
          "table / dash phase, strike position, multi-sort, focus, fractional borders, native scrolling, checkbox transitions and overflow on narrow footers",
        );
      } else if (content[key][name]) {
        content[key][name].forEach(visit);
        if (name.startsWith("p-table-"))
          gaps.add(
            "table / fractional borders, keyboard focus, native overflow scrollbar and checkbox transitions",
          );
        if (content[key][name][0].scroll)
          gaps.add(
            "scroll area / rounded overflow clipping, overscroll and platform wheel behavior",
          );
        if (content[key][name][0].fold)
          gaps.add("collapsible / native focus and transition interruption");
        gaps.add("content / native glyph rasterization and sub-180px wrapping");
      } else if (gauges[key][name]) {
        const { view, samples } = gauges[key][name];
        visit(view);
        if (samples)
          gaps.add(
            "progress / independent random sequence and frame scheduling",
          );
        if (view.children.length > 1)
          gaps.add("labels / native glyph rasterization and narrow wrapping");
      } else if (sliders[key][name]) {
        const { view } = sliders[key][name];
        visit(view);
        gaps.add(
          "slider / native focus, overlapping thumb gestures and shadow rendering",
        );
        if (view.tag === "form")
          gaps.add("form / browser alert presented as native toast");
        if (inventory.examples[name].components.includes("number-field"))
          gaps.add("number field / numeric drafts and formatting");
      } else if (groups[key][name] || radios[key][name] || checks[key][name]) {
        const group =
          groups[key][name] ?? radios[key][name] ?? checks[key][name];
        if (checks[key][name])
          gaps.add("checkbox / Tab traversal and narrow label wrapping");
        if (radios[key][name])
          gaps.add("radio / narrow text wrapping and focus placement");
        if (inventory.examples[name].components.includes("form")) {
          gaps.add("form / browser alert presented as native toast");
          for (const view of group.views)
            visit(view.children.find((n) => n.submit).submit.busy);
        }
        group.views.forEach(visit);
        group.tips?.forEach(visit);
      } else if (binary[key][name]) {
        for (const state of binary[key][name].states)
          for (const tree of [...state.layouts, ...state.hover, ...state.press])
            visit(tree);
        gaps.add("keyboard / focus ring");
        const view = binary[key][name].states[0].layouts[0];
        if (view.children.some((c) => c.tag === "#text"))
          gaps.add("layout / sub-256px inline label wrapping");
        if (binary[key][name].info.some((c) => c.disabled))
          gaps.add("paint / disabled group opacity");
      } else if (disclosures[key][name]) {
        disclosures[key][name].views.forEach(visit);
        gaps.add("accordion-trigger / narrow title wrapping");
        gaps.add("accordion-trigger / keyboard traversal uses native arrows");
      } else if (routes[key][name]) {
        const g = routes[key][name];
        g.views.forEach(visit);
        if (g.select)
          for (const n of Object.values(g.select).flat())
            if (n?.style) visit(n);
        gaps.add(
          "navigation / local state replaces browser history, native font and focus rendering",
        );
        if (name.startsWith("p-pagination-"))
          gaps.add(
            "pagination / minimum content width, responsive overflow and screen reader labels",
          );
        if (g.select)
          gaps.add("select / viewport collision handling and scroll arrows");
      } else if (joined[key][name]) {
        const g = joined[key][name];
        g.views.forEach(visit);
        if (g.pickers) {
          for (const picker of g.pickers.flat())
            for (const part of Object.values(picker).flat())
              if (part?.style) visit(part);
          gaps.add(
            "group / select collision, native keyboard focus and fractional widths",
          );
        }
        if (g.views[0].trail)
          gaps.add(
            "breadcrumb / native route destinations, screen reader text and widths below the widest item",
          );
        if (g.menu?.spec.hrefs)
          gaps.add("menu / native navigation replaces website routes");
        gaps.add(
          "group / native font rasterization and interaction transitions",
        );
        if (g.menu) {
          visit(g.menu.panel);
          for (const child of g.menu.submenus) visit(child.panel);
          if (g.menu.submenus.length)
            gaps.add(
              "menu / diagonal pointer grace, scroll overflow and collision positioning",
            );
          if (g.menu.spec.initial) {
            function visitAlternates(node) {
              if (node.alternate) visit(node.alternate);
              node.children.forEach(visitAlternates);
            }
            visitAlternates(g.menu.panel);
            gaps.add("menu / instantaneous selection indicator transitions");
          }
          gaps.add("menu / native popup transitions and collision handling");
          if (g.menu.spec.context)
            gaps.add("context-menu / dashed stroke and touch long press");
        }
      } else if (numbers[key][name]) {
        visit(numbers[key][name].view);
        gaps.add("number-field / native text metrics and focus transitions");
        if (numbers[key][name].view.tag === "form")
          gaps.add("form / native result notification replaces browser alert");
        if (
          numbers[key][name].view.children.some(
            (n) => n.slot === "number-field-scrub-area",
          ) ||
          name === "p-number-field-9" ||
          name === "p-number-field-10"
        )
          gaps.add("number-field / scrub cursor and screen edge wrapping");
      } else if (otp[key][name]) {
        otp[key][name].states.flat().forEach(visit);
        gaps.add(
          "otp-field / native text metrics, selection and focus animations",
        );
        gaps.add(
          "otp-field / platform autofill and screen reader announcements",
        );
      } else if (fields[key][name]) {
        fields[key][name].views.forEach(visit);
        for (const { bar, description, list } of fields[key][name].strength
          ?.states ?? []) {
          visit(bar);
          visit(description);
          visit(list);
        }
        if (fields[key][name].plan === "composer")
          gaps.add(
            "composer / narrow reflow, automatic wrapping, scrolling and platform input methods",
          );
        if (fields[key][name].plan === "copy")
          gaps.add(
            "clipboard / selects the editor value unless a host confirms the write",
          );
        gaps.add(
          "editor / native text metrics, wrapping and focus transitions",
        );
        if (fields[key][name].plan === "email")
          gaps.add(
            "editor / email syntax edge cases and platform keyboard submission",
          );
        if (fields[key][name].plan === "search")
          gaps.add("editor / platform search clear affordance");
        if (
          name.startsWith("p-textarea") ||
          name === "p-field-10" ||
          fields[key][name].plan === "format"
        )
          gaps.add("textarea / content-driven resizing");
      } else if (selections[key][name]) {
        const group = selections[key][name];
        group.views.forEach(visit);
        group.tips.filter(Boolean).forEach(visit);
      } else {
        const example = result[key][name];
        if (example.group) visit(example.group);
        for (const branch of example.branches ?? [example])
          Object.values(branch).forEach(visit);
        if (name.startsWith("p-drawer-"))
          gaps.add(
            "drawer / gesture velocity, nested scroll handoff, overscroll effects and focus trapping",
          );
        if (name.startsWith("p-sheet-"))
          gaps.add(
            "sheet / native text wrapping, focus trap, overflow fades and exit transition",
          );
        if (name.startsWith("p-dialog-")) {
          gaps.add(
            "dialog / focus trap, exit transition and short viewport scrolling",
          );
          gaps.add("dialog / native editor text metrics and selection");
        }
      }
    }
    report.examples[name] = {
      modes,
      unsupported: [...gaps].sort(),
      verified: false,
    };
  }
  writeFileSync("dist/coverage.json", JSON.stringify(report, null, 2));
  console.log(
    "Browser examples captured",
    Object.values(report.examples).filter((e) => e.modes.length === 4).length,
    "of",
    Object.keys(inventory.examples).length,
  );
  for (const name of Object.keys(report.examples))
    if (report.examples[name].unsupported.length)
      console.warn(
        name,
        "unresolved CSS",
        report.examples[name].unsupported.join(", "),
      );
  return result;
}
