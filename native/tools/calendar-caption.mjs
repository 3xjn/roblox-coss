import { settle } from "./browser.mjs";

import { measureOptions } from "./selects.mjs";

async function selectCaption(page, calendar, start, end, inspect, attachIcons) {
  const read = async (el) => {
    const n = await el.evaluate(inspect);
    await attachIcons(el, n);
    return n;
  };
  const spec = {
    start: +start[1] * 12 + +start[2],
    end: end ? +end[1] * 12 + +end[2] : undefined,
    throughDecember: !end,
  };
  const result = { spec };
  const triggers = calendar.locator("[data-slot=select-trigger]");
  if ((await triggers.count()) !== 2)
    throw Error("Expected two calendar selects");
  // Leave room for Base UI to align the selected option with its trigger.
  const main = page.locator("main");
  const css = await main.evaluate((n) => {
    const old = n.style.cssText;
    n.style.padding = "180px 0 0 48px";
    return old;
  });
  const base = await calendar.evaluate(inspect);
  const month = base.children[0].children.find((n) => n.tag !== "nav");
  const slot = (name) =>
    page.locator("[data-slot=select-" + name + "]:visible");
  for (const [i, trigger] of (await triggers.all()).entries()) {
    const key = i ? "year" : "month";
    const raw = await read(trigger);
    const value = part(raw.children[0], raw);
    const icon = part(raw.children[1].children[0], raw);
    icon.style.opacity *= raw.children[1].style.opacity;
    const viewport = page.viewportSize();
    if (i) await page.setViewportSize({ ...viewport, height: 560 });
    await trigger.click();
    await slot("list").waitFor();
    await settle(page);
    const g = { rows: [] };
    const list = slot("list");
    const rows = await measureOptions(g, raw, list, read, slot("positioner"));
    const labels = rows.map((n) => n.label);
    const current = rows[g.initial[0]];
    if (
      !current ||
      current.label !== value.text ||
      !rows.every(
        (n) =>
          n.style.height === current.style.height &&
          n.children[0].text === n.label,
      )
    )
      throw Error("Unexpected calendar options");
    if (!i) {
      if (labels.length !== 12) throw Error("Unexpected months");
      spec.months = labels;
    } else {
      const first = Math.floor(spec.start / 12),
        last = end
          ? +end[1]
          : await page.evaluate(() => new Date().getFullYear());
      if (
        labels.length !== last - first + 1 ||
        labels.some((v, j) => +v !== first + j)
      )
        throw Error("Unexpected calendar years");
    }
    const row = { ...rows[0], children: [] };
    spec[key] = { align: g.align };
    result[key] = {
      normal: part(raw, month),
      value,
      icon,
      panel: g.panel,
      row,
      hot: part(g.hot),
      line: part(rows[0].children[0], rows[0]),
      mark: part(g.mark.children[0], current),
    };
    if (i) {
      await list.evaluate((n) => (n.scrollTop = n.scrollHeight / 2));
      await settle(page);
      for (const direction of ["up", "down"]) {
        const arrow = await read(slot("scroll-" + direction + "-arrow"));
        const glyph = part(arrow.children[0], arrow);
        glyph.x = [0.5, glyph.x[1] - arrow.bounds[2] / 2];
        for (const control of [result.month, result.year]) {
          control[direction] = part(arrow);
          control[direction + "Icon"] = glyph;
        }
      }
    }
    await page.keyboard.press("Escape");
    await page.mouse.move(1, 1200);
    await settle(page);
    await slot("list").waitFor({ state: "hidden", timeout: 2000 });
    if (i) await page.setViewportSize(viewport);
  }
  await main.evaluate((n, old) => {
    n.style.cssText = old;
    window.scrollTo(0, 0);
  }, css);
  return result;
}

function part(node, origin = node) {
  const [x, y, w] = node.bounds;
  return {
    ...node,
    children: [],
    x: [0, x - origin.bounds[0]],
    y: y - origin.bounds[1],
    w: [0, w],
  };
}

// DayPicker overlays transparent browser selects on the Coss captions.
// Measure the visible wrappers and use Chromium's listbox rendition for
// option paint. The OS menu is outside the document and cannot be inspected.
async function browserCaption(
  calendar,
  base,
  start,
  end,
  inspect,
  attachIcons,
) {
  const month = base.children[0].children.find((n) => n.tag !== "nav");
  const spec = {
    start: Number(start[1]) * 12 + Number(start[2]),
    end: Number(end[1]) * 12 + Number(end[2]),
  };
  const result = { spec };
  for (const [i, select] of (
    await calendar.locator("select").all()
  ).entries()) {
    const key = i ? "year" : "month";
    const wrapper = select.locator("..");
    const raw = await wrapper.evaluate(inspect);
    await attachIcons(wrapper, raw);
    const normal = part(raw, month);
    const label = raw.children[1];
    const value = part(label, raw);
    const icon = part(label.children[1], raw);
    const options = await select.evaluate((el) => {
      const text = el.nextElementSibling.firstChild;
      if (text.nodeType !== Node.TEXT_NODE)
        throw Error("Expected text caption");
      const saved = text.data;
      try {
        return Array.from(el.options, (o) => {
          text.data = o.text;
          return {
            text: o.text,
            id: Number(o.value),
            width: el.parentElement.getBoundingClientRect().width,
          };
        });
      } finally {
        text.data = saved;
      }
    });
    if (
      options.length !== (i ? Number(end[1]) - Number(start[1]) + 1 : 12) ||
      options.some(
        (o, j) =>
          o.id !== j + (i ? Number(start[1]) : 0) ||
          (i && Number(o.text) !== o.id),
      )
    )
      throw Error("Unexpected native calendar range");
    if (!i) spec.months = options.map((o) => o.text);
    await select.focus();
    await settle(select.page());
    const focus = part(await wrapper.evaluate(inspect), month);
    await select.evaluate((el) => {
      const list = el.cloneNode(true);
      list.dataset.captureList = "";
      list.size = list.options.length;
      list.style.cssText =
        "position:fixed;inset:auto;top:0;left:0;opacity:1;width:" +
        el.parentElement.getBoundingClientRect().width +
        "px";
      el.parentElement.append(list);
      list.selectedIndex = 0;
      list.focus({ preventScroll: true });
    });
    const probe = wrapper.locator("[data-capture-list]");
    const menu = await probe.evaluate(inspect);
    await probe.evaluate((n) => n.remove());
    await settle(select.page());
    const panel = part(menu),
      row = part(menu.children[1]),
      hot = part(menu.children[0]);
    for (const part of [panel, row, hot]) part.w = [1, 0];
    if (
      !row.style.height ||
      row.style.height !== hot.style.height ||
      hot.style.bg[3] === 0 ||
      !icon.runs?.length ||
      !focus.style.ring
    )
      throw Error("Missing native selector styles");
    delete panel.style.editor;
    panel.unsupported.push(
      "native select / operating system popup approximated with browser listbox",
    );
    result[key] = { normal, focus, value, icon, panel, row, hot };
    spec[key] = {
      align: false,
      widths: options.map((o) => o.width),
      inset: icon.x[1] - normal.w[1],
      padding: value.x[1],
    };
  }
  const a = result.month.normal,
    b = result.year.normal;
  spec.center = (a.x[1] + b.x[1] + b.w[1]) / 2;
  spec.gap = b.x[1] - a.x[1] - a.w[1];
  const selects = calendar.locator("select");
  const original = await selects.evaluateAll((ns) => ns.map((n) => n.value));
  const change = async (i, v) => {
    await selects.nth(i).selectOption(String(v));
    await settle(selects.page());
  };
  await change(1, start[1]);
  await change(0, start[2]);
  if (!(await calendar.locator("nav button").first().isDisabled()))
    throw Error("Missing lower date bound");
  await change(1, end[1]);
  await change(0, end[2]);
  if (!(await calendar.locator("nav button").last().isDisabled()))
    throw Error("Missing upper date bound");
  await change(1, original[1]);
  await change(0, original[0]);
  await selects.first().blur();
  await settle(selects.page());
  return result;
}

export async function captureCaption(page, source, inspect, attachIcons) {
  const calendar = page.locator("[data-slot=calendar]");
  const base = await calendar.evaluate(inspect);
  const inputs = calendar.locator("input[role=combobox]");
  const yearOnly = source.includes('captionLayout="dropdown-years"');
  const start = source.match(/startMonth=\{new Date\((\d+), (\d+)\)\}/);
  const end = source.match(/endMonth=\{new Date\((\d+), (\d+)\)\}/);
  if (start && end && (await calendar.locator("select").count()) === 2)
    return browserCaption(calendar, base, start, end, inspect, attachIcons);
  if (start && source.includes("<SelectTrigger"))
    return selectCaption(page, calendar, start, end, inspect, attachIcons);
  if (
    !start ||
    (!end && !source.includes("endMonth={new Date()}")) ||
    !source.includes("autoHighlight") ||
    !source.includes("currentTarget.select()") ||
    (await inputs.count()) !== (yearOnly ? 1 : 2)
  )
    throw Error("Unsupported calendar caption");
  const spec = {
    start: Number(start[1]) * 12 + Number(start[2]),
    end: end ? Number(end[1]) * 12 + Number(end[2]) : undefined,
  };
  const result = { spec };
  const currentYear = await page.evaluate(() => new Date().getFullYear());
  const month = base.children[0].children.find((n) => n.tag !== "nav");
  if (yearOnly)
    result.label = part(month.children[0].children[0].children[0], month);
  for (const [i, input] of (await inputs.all()).entries()) {
    const key = yearOnly || i === 1 ? "year" : "month";
    const group = input.locator("../..");
    const raw = await group.evaluate(inspect);
    await attachIcons(group, raw);
    const control = group.locator("[data-slot=input-control]");
    const normal = part(await control.evaluate(inspect), month);
    const field = part(await input.evaluate(inspect), raw);
    const button = raw.children.find((n) => n.slot === "combobox-trigger");
    const toggle = part(button, raw);
    const icon = part(button.children[0].children[0], button);
    icon.style.opacity *= button.style.opacity;
    await input.click();
    const popup = page.locator("[data-slot=combobox-popup]");
    await popup.waitFor();
    await settle(page);
    const focus = part(await control.evaluate(inspect), month);
    const panel = part(await popup.locator("..").evaluate(inspect), raw);
    const list = await popup
      .locator("[data-slot=combobox-list]")
      .evaluate(inspect);
    const rows = popup.locator("[role=option]");
    const options = await rows.allInnerTexts();
    const selected = rows.and(popup.locator("[aria-selected=true]"));
    const current = await selected.evaluate(inspect);
    await attachIcons(selected, current);
    const mark = part(current.children[0], current);
    const check = part(current.children[0].children[0], current.children[0]);
    const sample = rows.first();
    const item = await sample.evaluate(inspect);
    const row = part(item),
      line = part(item.children.at(-1), item);
    await sample.hover();
    await settle(page);
    const hot = part(await sample.evaluate(inspect));
    const cap = await popup.evaluate((n) =>
      parseFloat(getComputedStyle(n).maxHeight.match(/([\d.]+)px\)?$/)[1]),
    );
    const gutter =
      (await popup
        .locator("[data-slot=scroll-area-viewport]")
        .evaluate((n) => n.getBoundingClientRect().width)) - list.bounds[2];
    const gap = panel.y - raw.bounds[3];
    panel.y = 0;
    if (gap < 0 || gap > 16 || !Number.isFinite(cap) || !field.style.editor)
      throw Error("Unexpected dropdown geometry");
    await input.fill("zzz");
    await settle(page);
    const empty = part(
      await popup.locator("[data-slot=combobox-empty]").evaluate(inspect),
    );
    await input.press("Escape");
    await input.blur();
    await page.mouse.move(1, 1200);
    await settle(page);
    if (
      (await popup.isVisible()) ||
      (await input.inputValue()) !== field.style.editor.value
    )
      throw Error("Calendar search failed to reset");
    if (key === "month") {
      if (options.length !== 12) throw Error("Month choices changed");
      spec.months = options;
    } else if (
      options.length !==
        (spec.end === undefined ? currentYear : Math.floor(spec.end / 12)) -
          Math.floor(spec.start / 12) +
          1 ||
      options.some((v, j) => Number(v) !== Math.floor(spec.start / 12) + j)
    )
      throw Error("Unexpected year range");
    spec[key] = { gap, cap, pad: list.style.y, inset: list.style.x, gutter };
    result[key] = {
      normal,
      field,
      toggle,
      icon,
      focus,
      panel,
      mark,
      check,
      row,
      line,
      hot,
      empty,
    };
  }
  return result;
}
