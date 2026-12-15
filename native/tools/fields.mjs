import { captureCodeField } from "./code-field.mjs";
import { captureProfileFields } from "./profile-fields.mjs";
import { emailMessages } from "./email-validity.mjs";
import { textLayouts } from "./wrapping.mjs";
import { suggestions } from "./composer.mjs";
import { formStates } from "./form-states.mjs";
import { captureCopy } from "./copy.mjs";
import { readTip } from "./tips.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { registry } from "./registry.mjs";

async function readInfo(page, id, inspect) {
  const src = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const ui = readFileSync(registry + "/ui/popover.tsx", "utf8");
  const constants = readFileSync(
    "node_modules/@base-ui/react/popover/utils/constants.js",
    "utf8",
  );
  const trigger = src.match(/<PopoverTrigger([\s\S]*?)<\/PopoverTrigger>/)?.[1];
  const props = src.match(/<PopoverPopup([^>]+)>/)?.[1];
  if (
    !trigger?.includes("openOnHover") ||
    !props?.includes("tooltipStyle") ||
    !props.includes('side="top"') ||
    /sideOffset|alignOffset/.test(props) ||
    /delay=/.test(trigger)
  )
    throw Error("Unsupported field popover " + id);
  const popup = page.locator("[data-slot=popover-popup]");
  await popup.waitFor();
  await popup.evaluate(async (n) => {
    await Promise.all(n.getAnimations().map((a) => a.finished));
  });
  const n = await popup.evaluate(inspect);
  const parts = flatten(n).filter((c) => c.text);
  if (parts.length !== 1 || parts[0].tag !== "p")
    throw Error("Expected one informational paragraph");
  n.text = parts[0].text;
  n.hint = {
    popover: true,
    side: "top",
    gap: Number(ui.match(/sideOffset = (\d+)/)[1]),
    delay: Number(constants.match(/OPEN_DELAY = (\d+)/)[1]) / 1000,
    timeout: 0,
  };
  return n;
}

function flatten(n) {
  return [n, ...n.children.flatMap(flatten)];
}
// display:contents contributes no containing box. Fit the descendants directly
// against their nearest rendered ancestor, including nested input controls.
export function boxes(n) {
  n.children = n.children.flatMap((c) =>
    c.style.display === "contents" ? boxes(c).children : [boxes(c)],
  );
  return n;
}
// Translate the small regex vocabulary used by the upstream strength
// checklist. Reject other constructs rather than testing JS patterns as Lua.
async function strengthStates(id, root, box, read, attachIcons, large, small) {
  const source = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const requirements = [
    ...source.matchAll(/regex:\s*\/([^/]+)\/,\s*text:\s*"([^"]+)"/g),
  ];
  const tests = requirements.map(([, pattern]) => {
    const min = pattern.match(/^\.\{(\d+),\}$/);
    if (min) return Number(min[1]);
    if (["[0-9]", "[a-z]", "[A-Z]"].includes(pattern)) return pattern;
    throw Error("Unsupported requirement " + pattern);
  });
  const meter = root.locator('[role="progressbar"]');
  if (
    !tests.length ||
    tests.length !== Number(await meter.getAttribute("aria-valuemax"))
  )
    throw Error("Missing strength requirements");
  const states = [];
  for (const sample of ["", "a", "aA", "aA1", "aA123456"]) {
    await box.fill(sample);
    await box.blur();
    await settle(root.page());
    const score = Number(await meter.getAttribute("aria-valuenow"));
    if (score !== states.length) throw Error("Unexpected strength score");
    const other = await read(small),
      view = await read(large);
    geometry(view, other, [0, 0, large, 800], [0, 0, small, 800]);
    await attachIcons(root, view);
    const [, bar, description, list] = view.children;
    const fill = bar.children[0];
    if (Math.abs(fill.w[0] - score / tests.length) > 0.001 || fill.w[1] !== 0)
      throw Error("Changed strength width");
    description.style.inlineText = true;
    if (list.children.length !== tests.length) throw Error("Checklist changed");
    for (const [i, row] of list.children.entries()) {
      const span = row.children[1];
      const [label, status] = span.children;
      const [, pattern, text] = requirements[i];
      const met = new RegExp(pattern).test(sample);
      if (
        label.text !== text ||
        status.text !== (met ? "- Requirement met" : "- Requirement not met")
      )
        throw Error("Unexpected requirement " + label.text);
      span.children = [label];
      label.style.inlineText = true;
    }
    states.push({ bar, description, list });
  }
  await box.fill("");
  await box.blur();
  await settle(root.page());
  return { tests, states };
}

// Measure the vertical layout response separately from width. Write directly
// to the DOM so counters, validation and submit handlers keep their state.
export async function measureGrowth(box, view, read) {
  const editor = flatten(view).find((n) => n.slot === "textarea");
  if (!editor?.unsupported.includes("content auto-growth")) return;
  const value = await box.evaluate((n) => {
    const old = n.value;
    n.value = Array(8).fill("x").join("\n");
    return old;
  });
  let tall;
  try {
    tall = await read();
  } finally {
    await box.evaluate((n, v) => {
      n.value = v;
    }, value);
  }
  const extra = tall.bounds[3] - view.bounds[3];
  if (extra <= 0) throw Error("Expected textarea to expand");
  function compare(n, t, parentHeight, parentShift) {
    if (n.slot !== t.slot || n.children.length !== t.children.length)
      throw Error("Textarea layout changed structure");
    const shift = t.bounds[1] - n.bounds[1];
    const dy = shift - parentShift;
    const dh = t.bounds[3] - n.bounds[3];
    if (dy || dh) {
      if (![0, extra].includes(dh) || ![0, extra].includes(dy))
        throw Error(
          "Nonlinear textarea layout " + n.slot + " " + [dy, dh, extra],
        );
      n.flow = { parentHeight, move: dy !== 0, stretch: dh !== 0 };
    }
    n.children.forEach((c, i) => compare(c, t.children[i], n.bounds[3], shift));
  }
  compare(view, tall, view.bounds[3], 0);
  if (!editor.flow?.stretch)
    throw Error("Textarea height did not track its container");
  editor.unsupported = editor.unsupported.map((gap) =>
    gap === "content auto-growth" ? "native line wrapping" : gap,
  );
}

export async function captureFields(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const adapters = {
    code: captureCodeField,
    registration: captureProfileFields,
  };
  const all = Object.keys(inventory.examples).filter(
    (n) => inventory.examples[n].editorPlan,
  );
  const names = all.filter(
    (n) => !(inventory.examples[n].editorPlan in adapters),
  );
  const { code, css } = await browserBundle(
    names,
    `
 import {flushSync} from 'react-dom';
 const root=createRoot(document.querySelector("main"));
 window.show=(id,key=id)=>{const Item=items[id];flushSync(()=>root.render(<Item key={key}/>))};
 `,
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });

      page.setDefaultTimeout(3000);
      const main = page.locator("main"),
        root = page.locator("main > *:not(span[role=status])"),
        inputs = main.locator("input,textarea,[data-slot=composer-input]");
      const resize = (w) =>
        main.evaluate((el, w) => {
          el.style.width = w + "px";
          // Focus and hover can scroll a wide measurement fixture on compact
          // viewports. All geometry is relative to the unscrolled parent.
          window.scrollTo(0, 0);
        }, w);
      const read = async (w) => {
        await resize(w);
        return boxes(await root.evaluate(inspect));
      };
      for (const id of names)
        try {
          const plan = inventory.examples[id].editorPlan;
          await page.mouse.move(1, 750);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const count = await inputs.count();
          if (count !== (plan === "fieldset" || plan === "profileForm" ? 2 : 1))
            throw Error("Editor count " + count);
          const box = inputs.first(),
            buttons = main.locator("button");
          const limit = await box.evaluate((n) => n.maxLength);
          // DOM order can differ from visual order in input-group addons.
          // Use the browser's resolved htmlFor/wrapping association when present.
          const targets = await main.evaluate((root) => {
            const inputs = Array.from(
              root.querySelectorAll(
                "input,textarea,[data-slot=composer-input]",
              ),
            );
            return Array.from(root.querySelectorAll("label"), (label) =>
              inputs.indexOf(label.control),
            );
          });
          const masked = (await box.getAttribute("type")) === "password";
          const initial = plan === "composer" ? "" : await box.inputValue();
          const group = (rows[id] = { views: [], count, plan });
          const tips = [];
          if (limit > 0) group.limit = limit;
          let lengths = [0];
          if (plan === "composer") {
            lengths = [0, 1, 2];
            group.maxWidth = (await read(720)).bounds[2];
            const send = main.locator("[data-slot=composer-submit]");
            if (!(await send.isDisabled()))
              throw Error("Unexpected empty submit");
          }
          if (plan === "copy") {
            lengths = [0, 1];
            await box.fill("edited URL");
            const probe = await captureCopy(buttons);
            if (probe.value !== "edited URL")
              throw Error("Copy did not read the live text");
            group.delay = probe.delay;
            await page.evaluate(() => window.resetCopy());
            await box.fill(initial);
            await box.blur();
            await settle(page);
          }
          if (plan === "clear") {
            await buttons.click();
            await settle(page);
            if (
              (await box.inputValue()) ||
              !(await box.evaluate((n) => n === document.activeElement))
            )
              throw Error("Unexpected clear behavior");
            lengths = [initial.length, 0];
          }
          if (plan === "counter") {
            const status = main.locator("[role=status]");
            group.remaining = !(await status.count());
            if (!group.limit) throw Error("Missing maxLength");
            lengths = Array.from({ length: String(limit).length }, (_, i) =>
              group.remaining
                ? Math.max(0, limit - (10 ** (i + 1) - 1))
                : i === 0
                  ? 0
                  : 10 ** i,
            );
            if (group.remaining) lengths.reverse();
            if (lengths[0] !== 0) throw Error("Missing initial counter state");
          }
          const form = ["emailForm", "messageForm", "profileForm"].includes(
            plan,
          )
            ? await formStates(page, id, group, inputs, buttons)
            : undefined;
          if (plan === "validity") {
            group.messages = await emailMessages(page);
            lengths = [0, 1, 2, 3, 4];
          }
          if (form) lengths = form.variants;
          if (form || id.startsWith("p-group-"))
            group.maxWidth = (await read(512)).bounds[2];
          const large = group.maxWidth ?? 512,
            small = plan === "composer" ? 320 : group.maxWidth ? 180 : 256;
          if (plan === "search" || plan === "email") lengths = [0, 1];
          if (plan === "password") {
            if (!masked || (await buttons.count()) !== 1)
              throw Error("Expected password toggle");
            lengths = [0, 1];
            if (await root.locator('[role="progressbar"]').count())
              group.strength = await strengthStates(
                id,
                root,
                box,
                read,
                attachIcons,
                large,
                small,
              );
          }
          const toggles = main.locator("button[aria-pressed]");
          if (plan === "format") {
            if ((await toggles.count()) !== 2)
              throw Error("Unknown formatting controls");
            lengths = [0, 1, 2, 3];
          }
          for (const length of lengths) {
            if (plan === "validity" && length) {
              // Capture pristine, valid, malformed, required, and corrected
              // states in order. Base UI exposes transitionStatus after an error.
              await box.fill(["", "a@b.test", "bad", "", "b@c.test"][length]);
              await box.press("Enter");
              await box.blur();
              await settle(page);
            }
            if (form) await form.show(length);
            if (plan === "password") {
              const type = length ? "text" : "password";
              if ((await box.getAttribute("type")) !== type)
                await buttons.click();
              await page.mouse.move(1, 750);
              await box.blur();
              await buttons.evaluate((n) => n.blur());
              await settle(page);
              if (
                (await box.getAttribute("type")) !== type ||
                (await box.inputValue()) !== initial
              )
                throw Error("Visibility state or value mismatch");
            }
            if (plan === "composer" && length) {
              await box.fill(length === 1 ? "hi" : "hi\nthere");
              await box.blur();
              await settle(page);
              if (
                await main.locator("[data-slot=composer-submit]").isDisabled()
              )
                throw Error("Expected enabled submit");
            }
            if (plan === "copy" && length) {
              const result = await captureCopy(buttons);
              if (result.value !== initial || result.delay !== group.delay)
                throw Error("Inconsistent copy behavior");
              await settle(page);
            }
            if (plan === "format") {
              for (let k = 0; k < 2; k++) {
                const toggle = toggles.nth(k);
                const pressed = String(Boolean(length & (1 << k)));
                if ((await toggle.getAttribute("aria-pressed")) !== pressed)
                  await toggle.evaluate((n) => n.click());
                await settle(page);
                if ((await toggle.getAttribute("aria-pressed")) !== pressed)
                  throw Error("Format state mismatch");
              }
              await box.blur();
            }
            if (plan === "email" && length) {
              await box.fill("invalid");
              await box.press("Enter");
              await main.locator("[data-slot=field-error]").waitFor();
              await box.blur();
              await settle(page);
            }
            if (plan === "search" && length) {
              await page.evaluate(() => {
                const timer = window.setTimeout;
                window.setTimeout = (fn, ms, ...args) => {
                  if (ms > 0) {
                    window.delay = ms;
                    window.setTimeout = timer;
                    window.finish = () => fn(...args);
                    return -1;
                  }
                  return timer(fn, ms, ...args);
                };
              });
              await box.fill("probe");
              await main.locator("svg[role=status]").waitFor();
              group.delay = await page.evaluate(() => window.delay / 1000);
              await box.blur();
              await settle(page);
            }
            if (plan === "clear" || plan === "counter") {
              await box.fill(
                plan === "clear" ? (length ? initial : "") : "i".repeat(length),
              );
              await box.blur();
              await settle(page);
            }
            const periods = await root.locator("svg").evaluateAll((nodes) =>
              nodes.map((n) => {
                const anim = n
                  .getAnimations()
                  .find((a) => a.effect.getTiming().iterations === Infinity);
                if (!anim) return 0;
                anim.pause();
                anim.currentTime = 0;
                return anim.effect.getTiming().duration / 1000;
              }),
            );
            for (let state = 0; state <= count; state++) {
              if (state) await inputs.nth(state - 1).focus();
              await page.mouse.move(1, 750);
              await settle(page);
              const measure = async (w) => {
                if (plan === "composer") {
                  await resize(w);
                  await settle(page);
                }
                return read(w);
              };
              const view = await measure(large),
                other = await measure(small);
              if (plan === "composer") {
                for (const tree of [view, other]) {
                  // The editor owns its draft. Discard browser-generated text
                  // nodes, transient scrollbar thumbs and the live announcer.
                  const area = flatten(tree).find(
                    (n) => n.slot === "composer-scroll-area",
                  );
                  area.children = area.children.filter(
                    (n) => n.slot === "scroll-area-viewport",
                  );
                  const editor = flatten(tree).find(
                    (n) => n.slot === "composer-input",
                  );
                  editor.text = "";
                  editor.style.editor.value = "";
                  editor.children = [];
                  tree.children = tree.children.filter((n) => n.tag !== "span");
                  const notice = tree.children.find((n) => n.tag === "p");
                  if (notice?.text) {
                    const [wraps] = await main
                      .locator(":scope > div > p")
                      .evaluateAll(textLayouts);
                    if (!wraps) throw Error("Missing composer description");
                    notice.style.wraps = wraps;
                    notice.fieldCopy = true;
                  } else if (notice) notice.counter = true;
                }
              }
              geometry(view, other, [0, 0, large, 800], [0, 0, small, 800]);
              await resize(large);
              await measureGrowth(box, view, () => read(large));
              if (plan === "validity") {
                const output = view.children.at(-1);
                const pre = output.children.at(-1).children[0];
                if (pre.slot !== "pre")
                  throw Error("Missing preformatted validity output");
                const [raw, height] = await main
                  .locator("pre")
                  .evaluate((n) => [n.textContent, n.scrollHeight]);
                const data = JSON.parse(raw);
                if (
                  data.state.valid !==
                    [null, true, false, false, true][length] ||
                  data.state.valueMissing !== (length === 3) ||
                  data.state.typeMismatch !== (length === 2)
                )
                  throw Error("Unexpected validity state " + raw);
                if (raw.split("\n").length * pre.style.line !== height)
                  throw Error("Nonuniform validity lines");
                pre.text = raw;
                output.validityHeight = height;
              }
              await attachIcons(root, view);
              if (group.strength) view.children.splice(1);
              let editor = 0,
                label = 0,
                icon = 0;
              function prepare(n, opacity) {
                const s = n.style;
                s.opacity *= opacity;
                if (s.sides.some((side) => side !== s.sides[0]))
                  n.partial = true;
                if (n.tag === "svg") {
                  const period = periods[icon++];
                  if (period) {
                    n.commandAction = "spin";
                    n.period = period;
                  }
                }
                if (n.tag === "label") {
                  const control = targets[label++];
                  n.editorIndex = control >= 0 ? control : editor;
                  if (n.editorIndex >= count)
                    throw Error("Unassociated label " + n.text);
                }
                if (
                  n.slot === "input-group-addon" &&
                  !flatten(n).some((c) => c.tag === "button")
                )
                  n.editorIndex = 0;
                if (s.editor) {
                  n.editorIndex = editor++;
                  if (masked && !(plan === "password" && length)) {
                    s.editor.masked = true;
                    n.unsupported.push(
                      "visual password mask only / native selection, cursor and clipboard differ",
                    );
                  }
                  n.text = "";
                  if (
                    plan === "validity" ||
                    form ||
                    ["search", "email", "counter", "clear"].includes(plan)
                  )
                    s.editor.value = initial;
                }
                if (
                  n.text &&
                  [
                    "field-description",
                    "fieldset-legend",
                    "field-error",
                  ].includes(n.slot)
                )
                  s.inlineText = true;
                if (
                  plan === "counter" &&
                  n.text ===
                    (group.remaining
                      ? String(limit - length)
                      : length + "/" + limit)
                )
                  n.counter = true;
                n.children.forEach((c) => prepare(c, s.opacity));
              }
              prepare(view, 1);
              if (
                plan === "counter" &&
                flatten(view).filter((n) => n.counter).length !== 1
              )
                throw Error("Counter mismatch");
              for (const [index, n] of flatten(view)
                .filter((n) => n.tag === "button")
                .entries()) {
                const target = buttons.nth(index);
                if (
                  !["tips", "format", "composer"].includes(plan) &&
                  (await buttons.count()) !== 1
                )
                  throw Error("Unexpected buttons");
                n.fieldAction =
                  plan === "clear"
                    ? "clear"
                    : n.disabled
                      ? "disabled"
                      : "button";
                if (plan === "composer" && !n.disabled)
                  n.fieldAction =
                    n.slot === "composer-submit"
                      ? "send"
                      : id === "p-composer-10"
                        ? "trigger" + index
                        : "attach";
                if (form && !n.disabled) n.fieldAction = "submit";
                if (plan === "password") n.fieldAction = "reveal";
                if (plan === "copy") n.fieldAction = "copy";
                if (plan === "format" && n.slot === "toggle")
                  n.fieldAction = "toggle" + index;
                if (!n.disabled) {
                  await target.hover();
                  await settle(page);
                  n.hover = await target.evaluate(inspect);
                  if (n.slot === "popover-trigger") {
                    tips[index] ??= await readInfo(page, id, inspect);
                    n.tip = tips[index];
                    n.unsupported.push(
                      "popover hover grace area, focus and transitions",
                    );
                  }
                  if (n.slot === "tooltip-trigger") {
                    const key = plan === "password" ? length : index;
                    tips[key] ??= await readTip(page, id, inspect);
                    n.tip = tips[key];
                  }
                  await page.mouse.down();
                  await settle(page);
                  n.press = await target.evaluate(inspect);
                  await page.mouse.move(1, 750);
                  await page.mouse.up();
                  if (plan === "clear") {
                    if (!(await box.inputValue())) await box.fill(initial);
                    if (!state) await box.blur();
                  }
                }
              }
              group.views.push(view);
            }
            if (form) await form.done(length);
            if (plan === "search" && length) {
              await page.evaluate(() => window.finish());
              await main
                .locator("svg[role=status]")
                .waitFor({ state: "hidden" });
            }
          }
          if (plan === "composer") {
            const status = main.locator('p[role=status],p[aria-live="polite"]');
            if ((await buttons.count()) === 2) {
              await buttons.first().click();
              group.attachment = await status.textContent();
              if (!group.attachment) throw Error("Missing attachment notice");
            }
            await box.fill("abc");
            await box.press("Enter");
            await settle(page);
            if (!(await status.count())) {
              if (
                (await box.innerText()).trim() ||
                !(await buttons.last().isDisabled())
              )
                throw Error("Unexpected composer submission");
              group.prefix = "";
            } else {
              const sent = await status.textContent();
              if (!sent.endsWith("abc") || !(await buttons.last().isDisabled()))
                throw Error("Unexpected composer submission: " + sent);
              group.prefix = sent.slice(0, -3);
            }
            await resize(320);
            group.menus = await suggestions(
              page,
              id,
              box,
              inspect,
              attachIcons,
            );
          }
        } catch (e) {
          throw Error(id + " " + width + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["light", "dark"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  for (const id of all) {
    const adapter = adapters[inventory.examples[id].editorPlan];
    if (!adapter) continue;
    const groups = await adapter(
      browser,
      faces,
      inventory,
      inspect,
      attachIcons,
    );
    for (const key of Object.keys(result)) result[key][id] = groups[key];
  }
  for (const key of Object.keys(result))
    result[key] = Object.fromEntries(all.map((id) => [id, result[key][id]]));
  writeFileSync("dist/fields.json", JSON.stringify(result));
  return result;
}
