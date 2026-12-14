import { geometry, settle } from "./tabs.mjs";

const find = (n, slot) =>
  n.slot === slot ? n : n.children.map((c) => find(c, slot)).find(Boolean);
const sections = (n) =>
  find(n, "table").children.filter((c) => c.slot !== "table-caption");
const rows = (n) => sections(n).flatMap((s) => s.children);

// Card tables paint adjacent cell backgrounds and outside edges as one band.
// Lower the uniform paint to the row so fractional column widths cannot leave seams.
export function band(row) {
  const first = row.children[0].style,
    last = row.children.at(-1).style;
  if (!first.bg[3]) return;
  if (!row.children.every((c) => String(c.style.bg) === String(first.bg)))
    throw Error("Nonuniform table band");
  Object.assign(row.style, {
    bg: first.bg,
    sides: [first.sides[0], last.sides[1], first.sides[2], first.sides[3]],
    edge: [first.edge[0], last.edge[1], first.edge[2], first.edge[3]],
    corners: [
      first.corners[0],
      last.corners[1],
      last.corners[2],
      first.corners[3],
    ],
    radius: first.radius,
  });
  row.partial = true;
  for (const c of row.children)
    Object.assign(c.style, {
      bg: [0, 0, 0, 0],
      sides: [0, 0, 0, 0],
      radius: 0,
    });
}

export async function tableLayouts(page, root, read, inspect, attachIcons) {
  const narrow = await read(180);
  const minimum = Math.ceil(find(narrow, "table").bounds[2]);
  const margin = 180 - find(narrow, "table-container").bounds[2];
  const view = await read(1536);
  const other = await read(minimum + margin);
  geometry(view, other, [0, 0, 1536, 800], [0, 0, minimum + margin, 800]);
  const container = find(view, "table-container");
  const body = find(view, "table-body");
  const table = find(view, "table");
  if (container.children.length !== 1 || table.w[0] !== 1)
    throw Error("Unsupported table sizing");
  view.style.minContainer = 180;
  container.table = { minimum, count: body.children.length };
  const paged = !!find(view, "pagination");
  for (const w of [180, Math.round((1536 + minimum) / 2)]) {
    const test = await read(w);
    function verify(n, t, width) {
      if (paged && n.slot.endsWith("footer")) return;
      const size = n.w[0] * width + n.w[1];
      if (
        Math.abs(t.bounds[2] - size) > 1.1 ||
        Math.abs(t.bounds[3] - n.style.height) > 0.1
      )
        throw Error(
          "Unsupported table interpolation " + [n.slot, w, t.bounds, size],
        );
      n.children.forEach((c, j) =>
        verify(
          c,
          t.children[j],
          n === container ? Math.max(size, minimum) : size,
        ),
      );
    }
    verify(view, test, w);
  }
  await read(760);
  const buttons = root.locator("[role=checkbox]");
  const selectable = await buttons.count();
  if (selectable && selectable !== body.children.length + 1)
    throw Error("Unsupported selection column");
  const separate = await root
    .locator("table")
    .evaluate((el) => getComputedStyle(el).borderCollapse === "separate");
  // A separated CSS table ignores row-group and row borders. Its cell
  // borders were hoisted into the body bands above for native rendering.
  if (separate) for (const row of rows(view)) row.style.sides = [0, 0, 0, 0];
  await paintCardFrame(root, view);
  if (selectable && body.children.length > 32)
    throw Error("Table selection exceeds native bitset");
  const footer = find(view, "table-footer");
  if (footer) footer.partial = true;
  const bands = rows(view);
  const locators = await root.locator("tr").all();
  if (locators.length !== bands.length) throw Error("Table row mismatch");
  for (const [i, row] of bands.entries()) {
    band(row);
    const index = body.children.indexOf(row) + 1;
    row.tableRow = index;
    await locators[i].hover();
    await settle(page);
    const hot = await locators[i].evaluate(inspect);
    band(hot);
    row.tableHover = hot.style.bg;
    for (const c of row.children) {
      c.children = c.children.filter((n) => n.tag !== "input");
      const copy = c.children.find((n) => n.tag === "div" && n.text);
      if (copy && !paged) {
        c.text = copy.text;
        c.style.textAlign = copy.style.textAlign;
        c.style.weight = copy.style.weight;
        c.children = [];
      }
      if (c.text) {
        c.cell = true;
        c.style.inlineText = c.style.textAlign !== "right";
      }
      const check = find(c, "checkbox");
      if (check) check.tableCheck = index;
    }
  }
  if (selectable) {
    const idle = () => page.mouse.move(2, 750);
    await buttons.nth(1).click();
    await idle();
    await settle(page);
    if ((await buttons.first().getAttribute("aria-checked")) !== "mixed")
      throw Error("Expected mixed header");
    const states = [];
    for (const i of [1, 0]) {
      const box = buttons.nth(i);
      const n = await box.evaluate(inspect);
      await attachIcons(box, n);
      geometry(n, n, n.bounds, n.bounds);
      states.push(n);
    }
    await buttons.first().click();
    await idle();
    await settle(page);
    if (
      (await root.locator("tbody [aria-checked=true]").count()) !==
      body.children.length
    )
      throw Error("Select all failed");
    const selected = await root.evaluate(inspect);
    for (const [i, row] of find(selected, "table-body").children.entries()) {
      band(row);
      body.children[i].selected = row.style.bg;
    }
    await buttons.first().click();
    await idle();
    await settle(page);
    if (await root.locator("tbody [aria-checked=true]").count())
      throw Error("Clear all failed");
    for (const row of bands) {
      const box = find(row, "checkbox");
      if (box) box.states = states;
    }
  }
  return [view];
}

export async function paintCardFrame(root, view) {
  if (view.slot === "card-frame") {
    view.style.bg = await root.evaluate((el) => {
      const layer = getComputedStyle(el, "::before");
      const base = getComputedStyle(el);
      if (
        layer.inset !== "0px" ||
        layer.opacity !== "1" ||
        layer.backgroundImage !== "none"
      )
        throw Error("Unsupported card frame overlay");
      const ctx = document.createElement("canvas").getContext("2d");
      for (const paint of [base.backgroundColor, layer.backgroundColor]) {
        ctx.fillStyle = paint;
        ctx.fillRect(0, 0, 1, 1);
      }
      return [...ctx.getImageData(0, 0, 1, 1).data];
    });
  }
}
