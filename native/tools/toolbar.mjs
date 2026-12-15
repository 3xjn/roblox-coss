import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { geometry } from "./tabs.mjs";
import { measureOptions } from "./selects.mjs";
import { readTip } from "./tips.mjs";

const id = "p-toolbar-1";
const flat = (n) => [n, ...n.children.flatMap(flat)];
const buttons = (n) => flat(n).filter((t) => t.tag === "button");
const trigger = (n) => buttons(n).find((t) => t.role === "combobox");

// ToolbarButton and TooltipTrigger compose into one DOM node. Probe by
// role instead of relying on the data-slot of the innermost control.
export async function captureToolbar(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const { code, css } = await browserBundle(
    [id],
    `const Demo=items["${id}"];createRoot(document.querySelector("main")).render(<Demo/>);`,
  );
  const out = {};
  async function mode(theme, width) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      page.setDefaultTimeout(4000);
      await page.setContent(
        documentHTML(
          theme,
          faces,
          css + "main{width:max-content;margin:330px auto 0}",
        ),
      );
      await page.addScriptTag({ content: code });
      const root = page.getByRole("toolbar");
      await root.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const controls = root.locator("button"),
        toggles = root.locator("button[aria-pressed]"),
        picker = root.getByRole("combobox"),
        list = page.locator("[data-slot=select-list]");
      async function read(el) {
        const node = await el.evaluate(inspect);
        await attachIcons(el, node);
        for (const n of flat(node)) {
          n.children = n.children.filter((c) => c.tag !== "input");
          if (
            n.text &&
            n.style.justify !== "center" &&
            ["start", "left"].includes(n.style.textAlign)
          )
            n.style.inlineText = true;
        }
        return node;
      }
      async function snapshot() {
        await settle(page);
        const n = await read(root);
        geometry(n, n, n.bounds, n.bounds);
        return n;
      }
      const align = () =>
        toggles.evaluateAll(
          (bs) => bs.findIndex((b) => b.ariaPressed === "true") + 1,
        );
      const initial = await align();
      const group = { initial, views: [], tips: [], selects: [], fonts: [] };
      out[theme + (width === 390 ? "compact" : "wide")] = { [id]: group };
      const leave = async () => {
        await page.mouse.move(1, 840);
        await settle(page);
      };
      // Measure each tooltip with a real pointer and wait for its previous
      // sibling to unmount before inspecting the next one.
      const tips = root.locator("[data-slot=tooltip-trigger]");
      for (let i = 0; i < (await tips.count()); i++) {
        await tips.nth(i).hover();
        const tip = await readTip(page, id, inspect);
        group.tips.push(tip);
        await leave();
        await page
          .locator("[data-slot=tooltip-popup]")
          .waitFor({ state: "hidden" });
      }
      if (
        !initial ||
        (await toggles.count()) !== 3 ||
        group.tips.length !== 6 ||
        (await controls.count()) !== 7
      )
        throw Error("Toolbar controls changed");
      for (let state = 0; state <= (await toggles.count()); state++) {
        await toggles
          .nth(state ? state - 1 : initial - 1)
          .evaluate((n) => n.click());
        const view = await snapshot();
        if ((await align()) !== state) throw Error("Alignment state mismatch");
        group.views.push(view);
        const nodes = buttons(view);
        for (const [i, n] of nodes.entries()) {
          if ((state > 0 && i !== state - 1) || n.role === "combobox") continue;
          const button = controls.nth(i);
          await button.hover();
          await settle(page);
          n.hover = await button.evaluate(inspect);
          await page.mouse.down();
          await settle(page);
          n.press = await button.evaluate(inspect);
          await page.mouse.move(1, 840);
          await page.mouse.up();
          await leave();
          if ((await align()) !== state)
            throw Error("Hover probe changed alignment");
        }
      }
      await toggles.nth(initial - 1).evaluate((n) => n.click());
      const open = async () => {
        await picker.evaluate((n) => n.click());
        await list.waitFor();
        await settle(page);
      };
      await open();
      const count = await list.getByRole("option").count();
      const first = await list
        .getByRole("option")
        .evaluateAll((ns) => ns.findIndex((n) => n.ariaSelected === "true"));
      if (count !== 3 || first < 0) throw Error("Toolbar fonts changed");
      group.font = first;
      // Intrinsic widths of both the toolbar and popup can change when
      // choosing a wider font name. Measure these as one layout per option.
      for (let i = 0; i < count; i++) {
        await list
          .getByRole("option")
          .nth(i)
          .evaluate((n) => n.click());
        await list.waitFor({ state: "hidden" });
        const view = await snapshot();
        group.fonts.push(view);
        const base = trigger(view);
        if (!base) throw Error("Missing font picker");
        base.tip = group.tips.at(-1);
        await open();
        const select = { base, decor: [], rows: [], pickerIndex: 0 };
        await measureOptions(
          select,
          base,
          list,
          read,
          page.locator("[data-slot=select-positioner]"),
        );
        if (select.initial[0] !== i || !select.mark)
          throw Error("Font selection mismatch");
        group.selects.push(select);
      }
      for (const select of group.selects) {
        select.values = group.fonts.map(trigger);
        if (
          !select.values.every(
            (n, i) => n.children[0].text === select.rows[i].label,
          )
        )
          throw Error("Font names changed");
      }
    } catch (e) {
      throw Error(id + " " + theme + width + " " + e.stack);
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/toolbar.json", JSON.stringify(out));
  return out;
}
