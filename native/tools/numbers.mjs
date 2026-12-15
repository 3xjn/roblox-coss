import { wrapsField } from "./registry.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { captureSubmit } from "./radios.mjs";
import { prepare } from "./content.mjs";

const flat = (n) => [n, ...n.children.flatMap(flat)];
function normalize(n, opacity = 1) {
  n.style.opacity *= opacity;
  n.children = n.children.filter(
    (c) => !(c.tag === "input" && c.slot === "input"),
  );
  for (const child of n.children) normalize(child, n.style.opacity);
  return n;
}
// Read the interaction defaults from the same installed Base UI build bundled by esbuild.
export function defaults() {
  const read = (name) =>
    readFileSync(
      "node_modules/@base-ui/react/number-field/" + name + ".js",
      "utf8",
    );
  const constants = read("utils/constants"),
    scrub = read("scrub-area/NumberFieldScrubArea");
  return {
    delay:
      Number(constants.match(/START_AUTO_CHANGE_DELAY = (\d+);/)[1]) / 1000,
    interval:
      Number(constants.match(/CHANGE_VALUE_TICK_DELAY = (\d+);/)[1]) / 1000,
    sensitivity: Number(scrub.match(/pixelSensitivity = (\d+),/)[1]),
  };
}
export async function captureNumbers(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      id === "p-input-group-6" ||
      wrapsField(inventory, id, "number-field") ||
      /^p-number-field-\d+$/.test(id),
  );
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
 `,
  );
  const timing = defaults();
  const out = {};
  async function mode(theme, width) {
    const result = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      locale: "en-US",
    });
    try {
      page.setDefaultTimeout(3500);
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const main = page.locator("main"),
        root = page.locator("main > :not(input)");
      const read = async (w) => {
        await main.evaluate((n, w) => (n.style.width = w + "px"), w);
        return prepare(normalize(await root.evaluate(inspect)));
      };
      for (const id of ids)
        try {
          await page.mouse.move(1, 750);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const cap = await root.evaluate(
            (n) => parseFloat(getComputedStyle(n).maxWidth) || undefined,
          );
          const max = cap ?? 512;
          const other = await read(180),
            view = await read(max);
          geometry(view, other, [0, 0, max, 800], [0, 0, 180, 800]);
          await attachIcons(root, view);
          const nodes = flat(view),
            groups = nodes.filter((n) => n.slot === "number-field-group");
          if (!groups.length && view.slot === "input-group") groups.push(view);
          const specs = await main
            .locator("input[type=number]")
            .evaluateAll((ns) =>
              ns.map((n) => ({
                initial: n.valueAsNumber,
                step: Number(n.step),
                disabled: n.disabled,
                min: n.min ? Number(n.min) : undefined,
                max: n.max ? Number(n.max) : undefined,
              })),
            );
          if (!specs.length || groups.length !== specs.length)
            throw Error("Missing number field");
          result[id] = { view, specs, cap, timing };
          for (const n of nodes) if (n.tag === "label") n.quantityLabel = 0;
          const submit = nodes.find((n) => n.slot === "button");
          if (submit) {
            await captureSubmit(page, root, view, inspect, attachIcons, submit);
            const value = String(specs[0].initial);
            if (!submit.submit.result.endsWith(value))
              throw Error("Unexpected form result");
            submit.quantityPrefix = submit.submit.result.slice(
              0,
              -value.length,
            );
            await page.mouse.move(1, 750);
          }
          for (const [index, group] of groups.entries()) {
            const spec = specs[index],
              field = main.locator("[data-slot=number-field]").nth(index);
            const input = field.locator("input"),
              inner = flat(group).find((n) => n.slot === "number-field-input");
            const area = nodes
              .filter((n) => n.slot === "number-field")
              [
                index
              ].children.find((n) => n.slot === "number-field-scrub-area");
            if (area) {
              area.quantityScrub = index;
              delete area.children[0].quantityLabel;
            }
            if (group.slot === "input-group") {
              const addons = group.children.filter(
                (n) => n.slot === "input-group-addon",
              );
              const targets = root.locator("[data-slot=input-group-addon]");
              for (const [i, addon] of addons.entries()) {
                await targets.nth(i).click();
                if (
                  !(await input.evaluate((n) => document.activeElement === n))
                )
                  throw Error("Number addon did not focus the input");
                addon.quantityLabel = index;
                await input.blur();
              }
            }
            group.quantityGroup = index;
            inner.quantityInput = index;
            const initial = inner.style.editor.value;
            spec.currency = initial.startsWith("$");
            if (
              initial !==
              new Intl.NumberFormat(
                "en-US",
                spec.currency ? { style: "currency", currency: "USD" } : {},
              ).format(spec.initial)
            )
              throw Error("Unsupported number format");
            if (!spec.disabled) {
              await input.focus();
              await settle(page);
              const focusTarget =
                group === view && view.slot === "input-group"
                  ? root
                  : field.locator("[data-slot=number-field-group]");
              group.focused = await focusTarget.evaluate(inspect);
              if (!group.focused.style.ring) throw Error("Missing focus ring");
              // Probe the real formatter and modifier steps away from the bounds.
              const base = spec.min ?? 0;
              const set = async (raw) => {
                await input.fill(String(raw));
                await input.blur();
                await settle(page);
              };
              const value = async () =>
                Number((await input.inputValue()).replace(/[$,]/g, ""));
              for (const [key, name] of [
                ["Alt", "small"],
                ["Shift", "large"],
              ]) {
                await set(base);
                await input.press(key + "+ArrowUp");
                await settle(page);
                spec[name] = Number(((await value()) - base).toFixed(8));
              }
              await set(base + 1.56789);
              spec.sample = await input.inputValue();
              if (
                spec.sample !==
                new Intl.NumberFormat(
                  "en-US",
                  spec.currency ? { style: "currency", currency: "USD" } : {},
                ).format(base + 1.56789)
              )
                throw Error("Precision mismatch " + spec.sample);
            }
            for (const action of group.children.filter(
              (n) => n.tag === "button",
            )) {
              action.quantityStep = index;
              action.delta = action.slot === "number-field-increment" ? 1 : -1;
              if (!spec.disabled) {
                const button = field.locator("[data-slot=" + action.slot + "]");
                await button.hover();
                await settle(page);
                action.hover = await button.evaluate(inspect);
              }
            }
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
  writeFileSync("dist/numbers.json", JSON.stringify(out));
  return out;
}
