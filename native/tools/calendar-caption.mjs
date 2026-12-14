import { settle } from "./browser.mjs";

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

export async function captureCaption(page, source, inspect, attachIcons) {
  const calendar = page.locator("[data-slot=calendar]");
  const base = await calendar.evaluate(inspect);
  const inputs = calendar.locator("input[role=combobox]");
  const yearOnly = source.includes('captionLayout="dropdown-years"');
  const start = source.match(/startMonth=\{new Date\((\d+), (\d+)\)\}/);
  const end = source.match(/endMonth=\{new Date\((\d+), (\d+)\)\}/);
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
