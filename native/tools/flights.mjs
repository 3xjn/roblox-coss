import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { prepare } from "./content.mjs";
import { tableLayouts, band } from "./tables.mjs";
import { captureSelects } from "./selects.mjs";
import { geometry, settle } from "./tabs.mjs";

const flat = (n) => [n, ...n.children.flatMap(flat)];
const find = (n, s) => flat(n).find((c) => c.slot === s);

// Compile the two generated CSS boxes into the same primitives as DOM
// children. Dashed borders use the CSS width with an approximate dash phase.
function timeDecorations(time) {
  const { opacity, strikeColor } = time.style;
  function box(parent, x, y, width, height, bg, border = 0, stroke = bg) {
    const radius = border ? width / 2 : 0;
    parent.children.push({
      slot: "div",
      tag: "div",
      text: "",
      children: [],
      unsupported: [],
      x: [0, x],
      w: [0, width],
      y,
      style: {
        ...parent.style,
        connector: undefined,
        strikeColor: undefined,
        inlineText: false,
        bg,
        width,
        height,
        border,
        radius,
        bottomRadius: radius,
        corners: Array(4).fill(radius),
        edge: Array(4).fill(stroke),
        sides: Array(4).fill(border),
      },
    });
  }
  for (const n of time.children) {
    n.style.opacity *= opacity;
    if (n.text) {
      // Keep the same template for cancelled and active flights.
      box(
        n,
        0,
        n.style.height / 2,
        n.style.width,
        1,
        strikeColor ?? [0, 0, 0, 0],
      );
      continue;
    }
    const { diameter, border, reverse, length, thickness, dot, dash } =
      n.style.connector;
    box(
      n,
      reverse ? length + n.style.gap : 0,
      0,
      diameter,
      diameter,
      [0, 0, 0, 0],
      border,
      dot,
    );
    const start = reverse ? 0 : diameter + n.style.gap;
    const count = Math.max(1, Math.round(length / (6 * thickness)));
    const unit = length / (2 * count - 1);
    for (let i = 0; i < count; i++)
      box(
        n,
        start + 2 * i * unit,
        (diameter - thickness) / 2,
        unit,
        thickness,
        dash,
      );
    n.unsupported = n.unsupported.filter((x) => x !== "::before decoration");
  }
}

export async function captureFlights(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter((n) =>
    /^p-table-[48]$/.test(n),
  );
  const visibleIcons = (el, tree) => attachIcons(el, tree, "svg:visible");
  const selects = await captureSelects(
    browser,
    faces,
    inventory,
    inspect,
    visibleIcons,
    ids,
  );
  const { code, css } = await browserBundle(
    ids,
    'import {flushSync} from "react-dom";const root=createRoot(document.querySelector("main"));window.show=id=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={id}/>))}',
  );
  const result = {};
  async function mode(key) {
    const width = key.endsWith("compact") ? 390 : 1024;
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    const groups = (result[key] = {});
    try {
      page.setDefaultTimeout(3500);
      await page.setContent(
        documentHTML(key.startsWith("dark") ? "dark" : "light", faces, css),
      );
      await page.addScriptTag({ content: code });
      const root = page.locator("main>:first-child");
      const read = async (w) => {
        await page
          .locator("main")
          .evaluate((el, w) => (el.style.width = w + "px"), w);
        return prepare(await root.evaluate(inspect));
      };
      const click = async (el) => {
        await el.evaluate((n) => n.click());
        await settle(page);
      };
      for (const id of ids) {
        await page.evaluate((id) => window.show(id), id);
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        const [view] = await tableLayouts(
          page,
          root,
          read,
          inspect,
          attachIcons,
        );
        const body = find(view, "table-body");
        const heads = find(view, "table-header").children[0].children.slice(1);
        const minimum = find(view, "table-container").table.minimum;
        const select = selects[key][id];
        const buttons = root.locator("[data-slot=pagination-link]");
        const headers = root.locator("th [role=button]");
        const pages = select.rows.length;
        const footer = [],
          records = [],
          orders = [],
          arrows = [];
        const sorted = root.locator("th[aria-sort]");
        const current = async () => await sorted.getAttribute("aria-sort");
        const sortedIndex = async () =>
          await sorted.evaluate((el) => el.cellIndex - 1);
        const initial =
          2 * (await sortedIndex()) +
          Number((await current()) === "descending");
        for (let i = 0; i < pages; i++) {
          if (i) await click(buttons.last());
          const main = await read(1536);
          await visibleIcons(root, main);
          const other = await read(
            minimum + 1536 - find(main, "table-container").style.width,
          );
          geometry(
            main,
            other,
            [0, 0, 1536, 800],
            [0, 0, other.style.width, 800],
          );
          const foot = main.children[1];
          const trigger = find(foot, "select-trigger");
          trigger.controlled = true;
          if (find(trigger, "select-value").text !== select.rows[i].label)
            throw Error("Wrong result range");
          let j = 0;
          for (const n of flat(foot)) {
            if (n.tag === "input") n.hiddenRadio = true;
            if (n.slot === "pagination-link") {
              n.step = j === 0 ? -1 : 1;
              if (!n.disabled) {
                await buttons.nth(j).hover();
                await settle(page);
                n.hover = await buttons.nth(j).evaluate(inspect);
                await page.mouse.move(1, 730);
                await settle(page);
              }
              for (const child of flat(n).slice(1))
                child.style.opacity *= n.style.opacity;
              j++;
            }
          }
          footer.push(foot);
          for (const row of find(main, "table-body").children) {
            band(row);
            row.children.shift();
            for (const c of row.children) if (c.text) c.cell = true;
            timeDecorations(row.children[1].children[0]);
            records.push(row);
          }
        }
        const codes = records.map(codeOfAfterCheck);
        if (
          new Set(codes).size !== codes.length ||
          codes.length > 32 ||
          codes.length !== pages * body.children.length
        )
          throw Error("Expected complete pages of unique flights");
        // Resolve the actual sorted orders including ties from the mounted TanStack table.
        for (const [column, head] of heads.entries()) {
          const control = head.children[0];
          control.sortColumn = column;
          control.text = control.text || control.children[0].text;
          control.children = [];
          control.style.inlineText = true;
          for (let direction = 0; direction < 2; direction++) {
            await click(headers.nth(column));
            if (
              (await sortedIndex()) !== column ||
              (await current()) !== (direction ? "descending" : "ascending")
            )
              throw Error("Unsupported sort cycle");
            if (!column) {
              const svg = sorted.locator("svg");
              const icon = await svg.evaluate(inspect);
              const parent = await sorted.evaluate(inspect);
              await attachIcons(sorted, parent);
              icon.runs = find(parent, "svg").runs;
              icon.x = [1, -icon.style.width];
              icon.w = [0, icon.style.width];
              icon.y = icon.bounds[1] - parent.bounds[1];
              arrows.push(icon);
            }
            const order = [];
            for (let i = 0; i < pages; i++) {
              if (i) await click(buttons.last());
              const keys = await root
                .locator("tbody tr")
                .evaluateAll((rows) => rows.map((r) => r.cells[1].innerText));
              order.push(...keys.map((code) => codes.indexOf(code)));
            }
            if (order.includes(-1) || new Set(order).size !== codes.length)
              throw Error("Incomplete sorted pages " + order);
            orders.push(order);
          }
        }
        if (orders[initial].some((v, i) => v !== i))
          throw Error("Unexpected initial sort");
        for (const head of heads) head.children[0].arrows = arrows;
        body.flightBody = true;
        view.children.length = 1;
        groups[id] = { view, records, footer, select, orders, initial };
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(Object.keys(selects).map(mode));
  writeFileSync("dist/flights.json", JSON.stringify(result));
  return result;
}
function codeOfAfterCheck(row) {
  return row.children[0].children[0].text;
}
