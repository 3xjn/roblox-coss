import { readFileSync, writeFileSync } from "node:fs";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { intervals, prepare } from "./content.mjs";
import { geometry, settle } from "./tabs.mjs";

export async function captureOTP(browser, faces, inventory, inspect) {
  const names = Object.keys(inventory.examples).filter((id) =>
    /^p-otp-field-\d+$/.test(id),
  );
  const { code, css } = await browserBundle(
    names,
    `
 import {flushSync} from 'react-dom';
 const root=createRoot(document.querySelector('main'));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
 `,
  );
  const out = {};
  async function mode(theme, width) {
    const result = (out[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      page.setDefaultTimeout(3000);
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const main = page.locator("main"),
        root = page.locator("main > *"),
        slots = main.locator("[data-slot=otp-field-input]");
      const read = async (w) => {
        await main.evaluate((el, w) => (el.style.width = w + "px"), w);
        const view = prepare(await root.evaluate(inspect));
        // The hidden form proxy and screen reader text have no visible box.
        view.children = view.children.filter(
          (n) => n.bounds[2] > 1 || n.bounds[3] > 1,
        );
        return view;
      };
      for (const id of names)
        try {
          const source = readFileSync(
            registry + "/particles/" + id + ".tsx",
            "utf8",
          );
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const first = slots.first();
          const spec = await first.evaluate((n) => ({
            length: Number(n.dataset.length),
            mask: n.type === "password",
            pattern: n.pattern,
          }));
          if (spec.length !== (await slots.count()))
            throw Error("length mismatch");
          if (spec.pattern === "\\d{1}") spec.reject = "%D";
          else if (spec.pattern === "[a-zA-Z0-9]{1}")
            spec.reject = "[^a-zA-Z0-9]";
          else {
            const range = source.match(
              /value\.replace\(\/\[\^(\d-\d)\]\/g, ""\)/,
            );
            const delay = source.match(/\}, (\d+)\);/);
            if (!range || !delay) throw Error("unknown normalizer");
            spec.reject = "[^" + range[1] + "]";
            spec.pulse = Number(delay[1]) / 1000;
          }
          const expected = source.match(/value === "(\d+)"/)?.[1];
          if (expected) spec.expected = expected;
          const group = (result[id] = { spec, states: [] });
          async function capture() {
            const layouts = [];
            for (const [a, b] of await root.evaluate(intervals)) {
              const view = await read(b),
                other = await read(a);
              geometry(view, other, [0, 0, b, 800], [0, 0, a, 800]);
              view.style.minContainer = a;
              layouts.push(view);
            }
            await main.evaluate((el) => (el.style.width = ""));
            group.states.push(layouts);
          }
          await capture();
          await slots.last().click();
          if (!(await first.evaluate((n) => n === document.activeElement)))
            throw Error("Unexpected focus");
          await settle(page);
          group.focus = (await first.evaluate(inspect)).style;
          // The UA draws the caret outside the DOM. Measure a line of its
          // actual font in the same document and resolve the CSS caret paint.
          group.focus.caret = await first.evaluate((input) => {
            const css = getComputedStyle(input);
            const probe = document.createElement("span");
            probe.style.cssText = "position:fixed;visibility:hidden";
            probe.style.font = css.font;
            probe.textContent = "0";
            document.body.append(probe);
            const range = document.createRange();
            range.selectNodeContents(probe);
            const height = range.getBoundingClientRect().height;
            probe.remove();
            const ctx = document.createElement("canvas").getContext("2d");
            ctx.fillStyle =
              css.caretColor === "auto" ? css.color : css.caretColor;
            ctx.fillRect(0, 0, 1, 1);
            if (!height || css.textAlign !== "center")
              throw Error("Unsupported OTP caret");
            return { height, color: [...ctx.getImageData(0, 0, 1, 1).data] };
          });
          if (spec.pulse) {
            await page.keyboard.type("9");
            await settle(page);
            group.invalid = (await first.evaluate(inspect)).style;
            if (
              !(await first.evaluate(
                (n) => n.ariaInvalid === "true" && !n.value,
              ))
            )
              throw Error("Missing rejection");
          }
          if (expected) {
            await page.keyboard.type("0".repeat(spec.length));
            await settle(page);
            if (!(await first.evaluate((n) => n.ariaInvalid === "true")))
              throw Error("Missing error");
            group.invalid = (await slots.last().evaluate(inspect)).style;
            await slots.last().blur();
            await settle(page);
            await capture();
            await first.click();
            await page.keyboard.type(expected);
            await slots.last().blur();
            await settle(page);
            if (
              (await slots.evaluateAll((nodes) =>
                nodes.map((n) => n.value).join(""),
              )) !== expected ||
              (await main.locator("[data-slot=field-error]").count())
            )
              throw Error("Missing success");
            await capture();
          }
          for (const layouts of group.states)
            for (const view of layouts) {
              const row = view.children.find((n) => n.slot === "otp-field");
              let index = 0;
              for (const n of row.children)
                if (n.slot === "otp-field-input") {
                  n.otp = index++;
                  n.text = "";
                  n.style.editor.value = "";
                }
              if (index !== spec.length) throw Error("slot mismatch");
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
  writeFileSync("dist/otp.json", JSON.stringify(out));
  return out;
}
