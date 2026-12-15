import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { captureCopy } from "./copy.mjs";
import { boxes, measureGrowth } from "./fields.mjs";
import { captureSelects } from "./selects.mjs";
import { geometry } from "./tabs.mjs";
import { readTip } from "./tips.mjs";

const id = "p-input-group-27";

export async function captureCodeField(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const selects = await captureSelects(
    browser,
    faces,
    inventory,
    inspect,
    attachIcons,
    [id],
  );
  const { code, css } = await browserBundle(
    [id],
    `const Demo=items["${id}"]; createRoot(document.querySelector("main")).render(<Demo/>);`,
  );
  const out = {};
  async function mode(theme, width) {
    const key = theme + (width === 390 ? "compact" : "wide");
    const group = (out[key] = { plan: "code", count: 1, views: [] });
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(3000);
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const main = page.locator("main"),
        root = main.locator("[data-slot=input-group]"),
        box = root.locator("textarea"),
        copy = root.locator("[data-slot=tooltip-trigger]");
      await box.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const read = async (w) => {
        await main.evaluate((n, w) => {
          n.style.width = w + "px";
          window.scrollTo(0, 0);
        }, w);
        const tree = boxes(await root.evaluate(inspect));
        // Base UI mirrors the selection in a hidden form input.
        const addon = tree.children.find((n) => n.slot === "input-group-addon");
        addon.children = addon.children.filter((n) => n.tag !== "input");
        return tree;
      };
      const sample = "const x = 1;";
      // Clearing the textarea before the timer elapses disables the check
      // button but leaves its copied state intact.
      for (const [value, copied] of [
        ["", false],
        [sample, false],
        [sample, true],
        ["", true],
      ]) {
        await box.fill(value);
        await box.blur();
        if (copied && value) {
          const probe = await captureCopy(copy);
          if (probe.value !== value) throw Error("Copy missed live code");
          group.delay = probe.delay;
        }
        await settle(page);
        if ((await copy.isDisabled()) !== !value)
          throw Error("Unexpected code copy availability");
        const views = [];
        for (const focused of [false, true]) {
          if (focused) await box.focus();
          await settle(page);
          const other = await read(256),
            view = await read(512);
          geometry(view, other, [0, 0, 512, 800], [0, 0, 256, 800]);
          await measureGrowth(box, view, () => read(512));
          await attachIcons(root, view);
          function prepare(n, opacity) {
            const s = n.style;
            s.opacity *= opacity;
            if (s.sides.some((side) => side !== s.sides[0])) n.partial = true;
            if (n.slot === "select-trigger") n.embedded = selects[key][id];
            if (n.slot === "textarea") {
              n.editorIndex = 0;
              n.text = s.editor.value = "";
            }
            if (n.slot === "tooltip-trigger") {
              n.fieldAction = n.disabled ? "disabled" : "copy";
              views.push(n);
            }
            n.children.forEach((c) => prepare(c, s.opacity));
          }
          prepare(view, 1);
          group.views.push(view);
        }
        if (views.length !== 2)
          throw Error("Expected one code action per view");
        if (value) {
          await box.blur();
          await read(320);
          await copy.hover();
          const tip = await readTip(page, id, inspect);
          const hover = await copy.evaluate(inspect);
          await page.mouse.down();
          await settle(page);
          const press = await copy.evaluate(inspect);
          await page.mouse.move(1, 750);
          await page.mouse.up();
          for (const button of views)
            Object.assign(button, { tip, hover, press });
        }
      }
      await page.evaluate(() => window.resetCopy());
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  return out;
}
