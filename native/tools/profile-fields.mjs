import { readFileSync } from "node:fs";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { fitSelect } from "./cards.mjs";
import { captureSelects } from "./selects.mjs";
import { geometry } from "./tabs.mjs";

const id = "p-field-18";
const flat = (n) => [n, ...n.children.flatMap(flat)];
const name = "Ada",
  email = "ada@example.org";

export async function captureProfileFields(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const source = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const delay = Number(source.match(/setTimeout\(r, (\d+)\)/)?.[1]);
  if (!delay) throw Error("Missing registration delay");
  const selectAt = (w) =>
    captureSelects(
      browser,
      faces,
      inventory,
      inspect,
      attachIcons,
      [id],
      {},
      w,
    );
  const small = await selectAt(256),
    large = await selectAt(320);
  const { code, css } = await browserBundle(
    [id],
    `
    import {flushSync} from "react-dom";
    const root=createRoot(document.querySelector("main")), Demo=items["${id}"];
    window.show=key=>flushSync(()=>root.render(<Demo key={key}/>));
    window.alert=message=>window.message=message;
    const timer=window.setTimeout;
    window.setTimeout=(fn,ms,...args)=>{
      if(ms!==${delay} || !window.submitting) return timer(fn,ms,...args);
      window.finish=()=>fn(...args);
      return -1;
    };
  `,
  );
  const out = {};
  async function mode(key) {
    const select = small[key][id];
    fitSelect(select, large[key][id]);
    const page = await browser.newPage({
      viewport: { width: key.endsWith("wide") ? 1024 : 390, height: 800 },
    });
    page.setDefaultTimeout(4000);
    try {
      await page.setContent(
        documentHTML(key.startsWith("dark") ? "dark" : "light", faces, css),
      );
      await page.addScriptTag({ content: code });
      const form = page.locator("form"),
        inputs = form.locator("input[required]"),
        button = form.locator("button[type=submit]"),
        spinner = button.locator("svg[role=status]"),
        checkbox = form.locator("[role=checkbox]");
      const group = (out[key] = {
        plan: "registration",
        count: 2,
        views: [],
        roles: [],
      });
      const clear = () => page.mouse.move(1, 750);
      async function reset(key) {
        await clear();
        await page.evaluate(async (key) => {
          window.show(key);
          await document.fonts.ready;
        }, key);
        await settle(page);
      }
      async function fill() {
        await inputs.first().fill(name);
        await inputs.last().fill(email);
      }
      async function loading() {
        await page.evaluate(() => {
          window.submitting = true;
          window.message = null;
        });
        await button.evaluate((n) => n.click());
        await spinner.waitFor();
        await page.evaluate(() => (window.submitting = false));
        if (!(await button.isDisabled()))
          throw Error("Expected loading submit");
        return spinner.evaluate((n) => {
          const a = n
            .getAnimations()
            .find((a) => a.effect.getTiming().iterations === Infinity);
          a.pause();
          a.currentTime = 0;
          return a.effect.getTiming().duration / 1000;
        });
      }
      async function finish() {
        await page.evaluate(() => window.finish());
        await spinner.waitFor({ state: "hidden" });
        return page.evaluate(() => window.message);
      }
      await reset("probe");
      const controls = await form
        .locator("label")
        .evaluateAll((ns) =>
          ns.map((n) => n.control?.name || n.control?.dataset.slot),
        );
      if (
        controls.join() !== "fullName,email,select-trigger,newsletter" ||
        (await inputs.evaluateAll((ns) => ns.map((n) => n.type).join())) !==
          "text,email"
      )
        throw Error("Changed registration control associations");
      await fill();
      await loading();
      const empty = await finish();
      const newsletter = () =>
        form.evaluate((n) => String(new FormData(n).get("newsletter")));
      const unchecked = await newsletter();
      for (const [i, row] of select.rows.entries()) {
        await form.locator("[role=combobox]").evaluate((n) => n.click());
        await settle(page);
        const option = page.locator("[role=option]").nth(i);
        if ((await option.textContent()) !== row.label)
          throw Error("Changed role option order");
        await option.evaluate((n) => n.click());
        await settle(page);
        group.roles.push(
          await form.evaluate((n) => new FormData(n).get("role")),
        );
      }
      await form.locator("label").last().click();
      await clear();
      await settle(page);
      const checked = await checkbox.evaluate(inspect);
      await attachIcons(checkbox, checked);
      geometry(checked, checked, checked.bounds, checked.bounds);
      await loading();
      const message = await finish();
      const newsletters = [unchecked, await newsletter()];
      // Split the alert at actual values in field order, including the
      // submitted value rather than the visible label of the role.
      const parts = [];
      let rest = message;
      for (const value of [name, email, group.roles.at(-1), newsletters[1]]) {
        const index = rest.indexOf(value);
        if (!value || index < 0)
          throw Error("Missing registration value: " + value);
        parts.push(rest.slice(0, index));
        rest = rest.slice(index + value.length);
      }
      parts.push(rest);
      if (
        empty !==
        parts[0] +
          name +
          parts[1] +
          email +
          parts[2] +
          parts[3] +
          newsletters[0] +
          parts[4]
      )
        throw Error("Changed registration result: " + message);
      group.newsletters = newsletters;
      group.form = {
        parts,
        delay: delay / 1000,
      };
      await reset(0);
      await button.hover();
      await settle(page);
      const hover = await button.evaluate(inspect);
      await page.mouse.down();
      await settle(page);
      const press = await button.evaluate(inspect);
      await clear();
      await page.mouse.up();
      async function read(w) {
        await form.evaluate((n, w) => {
          n.parentElement.style.width = w + "px";
          window.scrollTo(0, 0);
        }, w);
        const tree = await form.evaluate(inspect);
        // Ignore hidden Base UI form proxies for select and checkbox.
        for (const n of flat(tree))
          if (
            n.children.some((c) =>
              ["select-trigger", "checkbox"].includes(c.slot),
            )
          )
            n.children = n.children.filter((c) => c.tag !== "input");
        return tree;
      }
      // The first two bits encode the visible errors. Variant 4 is pending.
      for (let variant = 0; variant <= 4; variant++) {
        await reset(variant);
        let period;
        if (variant === 4) {
          await fill();
          period = await loading();
        } else if (variant) {
          if (!(variant & 1)) await inputs.first().fill(name);
          if (!(variant & 2)) await inputs.last().fill(email);
          else if (variant === 2) await inputs.last().fill("malformed");
          await button.evaluate((n) => n.click());
          await form.locator("[data-slot=field-error]").first().waitFor();
          const mask = await inputs.evaluateAll((ns) =>
            ns.reduce(
              (m, n, i) =>
                n.getAttribute("aria-invalid") === "true" ? m | (1 << i) : m,
              0,
            ),
          );
          if (mask !== variant)
            throw Error("Unexpected registration errors " + mask);
        }
        await page.evaluate(() => document.activeElement.blur());
        for (let focus = 0; focus <= 2; focus++) {
          if (focus) await inputs.nth(focus - 1).focus();
          await settle(page);
          const view = await read(512),
            other = await read(256);
          geometry(view, other, [0, 0, 512, 800], [0, 0, 256, 800]);
          await attachIcons(form, view);
          let editor = 0,
            label = 0;
          for (const n of flat(view)) {
            if (n.style.editor) {
              n.editorIndex = editor++;
              n.text = "";
              n.style.editor.value = "";
            }
            if (n.tag === "label") {
              if (label < 2) n.editorIndex = label;
              else n.fieldAction = label === 2 ? "role" : "newsletter";
              label++;
            }
            if (n.slot === "select-trigger") {
              n.embedded = select;
              n.fieldAction = "role";
            }
            if (n.slot === "checkbox") {
              n.fieldAction = "newsletter";
              n.checkedView = checked;
            }
            if (n.slot === "button") {
              n.fieldAction = period ? "disabled" : "submit";
              if (!period) Object.assign(n, { hover, press });
              else
                Object.assign(
                  flat(n).find((c) => c.tag === "svg"),
                  { commandAction: "spin", period },
                );
            }
            if (["field-error", "field-description"].includes(n.slot))
              n.style.inlineText = true;
          }
          if (editor !== 2 || label !== 4)
            throw Error("Unexpected registration layout");
          group.views.push(view);
        }
        if (period) await finish();
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(Object.keys(small).map(mode));
  return out;
}
