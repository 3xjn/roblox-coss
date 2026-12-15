import { scrollMetrics, activeScroll } from "./scroll-metrics.mjs";
import { transformSync } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { captureCaption } from "./calendar-caption.mjs";
import { registry } from "./registry.mjs";
import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { boxes } from "./fields.mjs";
import { geometry } from "./tabs.mjs";

const epoch = "2026-12-14";
const offset = (date) => (Date.parse(date) - Date.parse(epoch)) / 86400000;
const flat = (n) => [n, ...n.children.flatMap(flat)];
function relative(n, root) {
  const [x, y, w] = n.bounds;
  n.x = [0, x - root.bounds[0]];
  n.y = y - root.bounds[1];
  n.w = [0, w];
  return n;
}
// Compile the civil-date expressions used by preset handlers. Keep month
// and year boundaries relative to the player's day, including leap years.
function dateExpr(expr) {
  let months = 0,
    days = 0,
    edge;
  const boundary = expr.match(
    /^(startOfMonth|endOfMonth|startOfYear|endOfYear)\((.*)\)$/,
  );
  if (boundary) [, edge, expr] = boundary;
  if (expr !== "today") {
    const add = expr.match(/^addDays\(today, (\d+)\)$/);
    if (add) return { months, days: Number(add[1]), edge };
    const match = expr.match(/^sub(Days|Months|Years)\(today, (\d+)\)$/);
    if (!match) throw Error("Unsupported date expression " + expr);
    if (match[1] === "Days") days = -Number(match[2]);
    else months = -Number(match[2]) * (match[1] === "Years" ? 12 : 1);
  }
  return { months, days, edge };
}
async function capturePresets(
  page,
  source,
  inspect,
  root = page.locator("main > div"),
) {
  const actions = [
    ...source.matchAll(
      /setDate\((\w+|\{[^}]+\})\);\s+setMonth\((\w+)(\.to)?\);/g,
    ),
  ];
  const buttons = root.locator(":scope > div:first-child button");
  if (!actions.length || actions.length !== (await buttons.count()))
    throw Error("Unexpected preset actions");
  const frame = await root.evaluate(inspect);
  const grid = relative(
    await page.locator("[data-slot=calendar]").evaluate(inspect),
    frame,
  );
  const divider = await root.evaluate((n) => {
    for (const panel of [
      n.firstElementChild,
      n.firstElementChild.firstElementChild,
    ]) {
      const s = getComputedStyle(panel),
        b = panel.getBoundingClientRect(),
        r = n.getBoundingClientRect();
      const top = parseFloat(s.borderTopWidth),
        right = parseFloat(s.borderRightWidth);
      if (!top && !right) continue;
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.fillStyle = top ? s.borderTopColor : s.borderRightColor;
      ctx.fillRect(0, 0, 1, 1);
      return {
        box: [
          b.left - r.left + (right ? b.width - right : 0),
          b.top - r.top,
          right || b.width,
          top || b.height,
        ],
        color: [...ctx.getImageData(0, 0, 1, 1).data],
      };
    }
  });
  if (!divider) throw Error("Missing preset divider");
  const presets = [],
    choices = [];
  for (const [i, [, name, month, range]] of actions.entries()) {
    const inline = name.startsWith("{");
    const expr =
      inline || name === "today"
        ? name
        : source.split("const " + name + " = ")[1].split(";")[0];
    const bounds = expr.match(/^\{\s*from: (.+),\s+to: (.+),\s*\}$/);
    if (
      inline
        ? bounds?.[2] !== month || range
        : name !== month || !!range !== !!bounds
    )
      throw Error("Unexpected preset month");
    choices.push((bounds ? bounds.slice(1) : [expr]).map(dateExpr));
    const button = buttons.nth(i);
    const n = relative(await button.evaluate(inspect), frame);
    n.style.inlineText = ["flow-start", "flex-start", "start"].includes(
      n.style.justify,
    );
    await button.hover();
    await settle(page);
    n.hot = await button.evaluate(inspect);
    presets.push(n);
  }
  return {
    presets,
    panel: {
      width: frame.bounds[2],
      height: frame.bounds[3],
      x: grid.x[1],
      y: grid.y,
      divider,
      choices,
    },
  };
}

function pricePlan(source) {
  if (!source.includes("disabled={isDateDisabled}")) return;
  const days = source.match(/for \(let i = 0; i < (\d+); i\+\+\)/);
  const range = source.match(
    /Math\.floor\(Math\.random\(\) \* \((\d+) - (\d+) \+ 1\)\) \+ (\d+)/,
  );
  const threshold = source.match(/const GOOD_PRICE_THRESHOLD = (\d+);/);
  const prefix = source.match(/([^\s])\{price\}\s*<\/span>/);
  if (
    !days ||
    !range ||
    range[2] !== range[3] ||
    !threshold ||
    !prefix ||
    !source.includes("price < GOOD_PRICE_THRESHOLD") ||
    !source.includes("date.setDate(todayDate.getDate() + i)") ||
    !source.includes("!mockPriceData[")
  )
    throw Error("Unsupported price calendar");
  return {
    days: +days[1],
    min: +range[2],
    max: +range[1],
    threshold: +threshold[1],
    prefix: prefix[1],
  };
}

async function capturePrices(page, id, plan, inspect) {
  // Force both ends of the upstream random distribution while measuring CSS.
  await page.evaluate((id) => {
    const original = Math.random;
    let i = 0;
    Math.random = () => (i++ % 2 ? 0 : 1 - Number.EPSILON);
    window.restorePriceRandom = () => {
      Math.random = original;
    };
    window.show(id, id + "-prices");
  }, id);
  try {
    await settle(page);
  } finally {
    await page.evaluate(() => window.restorePriceRandom());
  }
  const cells = page.locator("td[data-day] button:not(:disabled)");
  const first = cells.first();
  const read = async (button) => {
    const raw = await button.evaluate(inspect);
    const stack = raw.children[0],
      price = stack.children.at(-1);
    if (price.tag !== "span" || !price.text.startsWith(plan.prefix))
      throw Error("Missing price");
    const line = relative(price, raw);
    line.x = [0, 0];
    line.w = [0, raw.style.width];
    return {
      line,
      top: stack.bounds[1] - raw.bounds[1],
      height: stack.style.line,
    };
  };
  const parts = {};
  for (const [key, amount] of [
    ["low", plan.min],
    ["normal", plan.max],
  ]) {
    const button = cells
      .filter({ has: page.getByText(plan.prefix + amount, { exact: true }) })
      .last();
    const normal = await read(button);
    if (
      await button.evaluate((n) =>
        n.parentElement.hasAttribute("data-selected"),
      )
    )
      throw Error("Expected unselected price");
    await button.click();
    await settle(page);
    const active = await read(button);
    if (
      !(await button.evaluate((n) =>
        n.parentElement.hasAttribute("data-selected"),
      ))
    )
      throw Error("Missing selected price");
    parts[key] = normal.line;
    parts[key + "Selected"] = active.line;
    plan.top = normal.top;
    plan.height = normal.height;
  }
  await first.click();
  await page.mouse.move(1, 1200);
  await settle(page);
  if (
    !(await first.evaluate(
      (n) =>
        n.parentElement.hasAttribute("data-today") &&
        n.parentElement.hasAttribute("data-selected"),
    ))
  )
    throw Error("Price calendar failed to reset");
  return { plan, parts };
}

function disabledRules(source) {
  const prices = pricePlan(source);
  if (prices) return { priceDays: prices.days };
  if (source.includes("disabled={[{ before: today }]}"))
    return { beforeToday: true };
  if (source.includes("disabled={[{ after: today }]}"))
    return { afterToday: true };
  if (!source.includes("disabled=")) return;
  if (
    !source.includes("excludeDisabled") ||
    !source.includes("before: new Date()")
  )
    throw Error("Unsupported calendar exclusions");
  const weekdays = JSON.parse(source.match(/dayOfWeek: (\[[^\]]+\])/)[1]);
  const intervals = [
    ...source.matchAll(
      /from: addDays\(today, (\d+)\),\s+to: addDays\(today, (\d+)\)/g,
    ),
  ].map(([, a, b]) => [Number(a), Number(b)]);
  return { weekdays, intervals };
}
async function captureAppointments(page, source, inspect) {
  if (
    !source.includes('format(date, "EEEE, d")') ||
    !source.includes("setTime(null)") ||
    !source.includes("if (newDate)")
  )
    throw Error("Unexpected appointment behavior");
  const root = await page.locator("main > div").evaluate(inspect);
  const area = page.locator("[data-slot=scroll-area-viewport]").locator("..");
  const view = await area.evaluate(inspect);
  const viewport = view.children.find((n) => n.slot === "scroll-area-viewport");
  const scroll = await scrollMetrics(area, view);
  const group = page.locator("[data-slot=toggle-group]");
  const wrapper = await group.locator("..").evaluate(inspect);
  const heading = relative(wrapper.children[0], viewport);
  heading.x[1] += heading.style.x;
  heading.w[1] -= heading.style.x;
  const slots = wrapper.children[1].children.map((n) => relative(n, viewport));
  const items = group.locator("button");
  const disabled = await items.evaluateAll((nodes) =>
    nodes.map((n) => n.disabled || n.getAttribute("aria-disabled") === "true"),
  );
  if (
    slots.length !== disabled.length ||
    !disabled.some(Boolean) ||
    !slots.every((n) => /^\d\d:\d\d$/.test(n.text))
  )
    throw Error("Unexpected appointment list");
  for (const [i, n] of slots.entries()) n.disabled = disabled[i];
  const sample = items.nth(disabled.indexOf(false));
  await sample.hover();
  await settle(page);
  Object.assign(scroll, await activeScroll(area));
  const hot = await sample.evaluate(inspect);
  await sample.click();
  await settle(page);
  const selectedHot = await sample.evaluate(inspect);
  await page.mouse.move(1, 900);
  await settle(page);
  const selected = relative(await sample.evaluate(inspect), viewport);
  const pressed = () =>
    sample.evaluate(
      (n) =>
        n.hasAttribute("data-pressed") ||
        n.getAttribute("aria-pressed") === "true" ||
        n.getAttribute("aria-checked") === "true",
    );
  if (!(await pressed())) throw Error("Time selection did not persist");
  await sample.click();
  await settle(page);
  if (await pressed()) throw Error("Time selection did not toggle off");
  await sample.click();
  const day = page.locator('td[data-day="2026-12-15"] button');
  await day.click();
  await settle(page);
  if (
    (await pressed()) ||
    (await group.locator("..").evaluate((n) => n.children[0].innerText)) !==
      "Tuesday, 15"
  )
    throw Error("Day change failed to reset time");
  await page.locator("td[data-today] button").click();
  await page.mouse.move(1, 900);
  await settle(page);
  const horizontal = viewport.bounds[0] === root.bounds[0];
  const border = horizontal ? root.children[1].children[0] : view;
  const side = horizontal ? 0 : 3;
  if (border.style.sides[side] !== 1)
    throw Error("Unexpected appointment divider");
  const divider = {
    box: [
      border.bounds[0] - root.bounds[0],
      border.bounds[1] - root.bounds[1],
      horizontal ? border.bounds[2] : 1,
      horizontal ? 1 : border.bounds[3],
    ],
    color: border.style.edge[side],
  };
  viewport.scroll = scroll;
  viewport.children = [];
  relative(viewport, root);
  return {
    spec: { width: root.bounds[2], height: root.bounds[3], disabled, divider },
    viewport,
    heading,
    slots,
    hot,
    selected,
    selectedHot,
  };
}

// Compile the upstream time filter over the entire reachable input space.
// Only non-empty matches are shipped. No per-frame option scanning in Luau.
async function captureTime(page, source, inspect, attachIcons) {
  const slot = (name) => page.locator("[data-slot=" + name + "]");
  const root = await page.locator("main > div").evaluate(inspect);
  const group = slot("autocomplete-input-group");
  const input = slot("autocomplete-input");
  const raw = await group.evaluate(inspect);
  await attachIcons(group, raw);
  const normal = relative(await slot("input-control").evaluate(inspect), root);
  const field = relative(await input.evaluate(inspect), raw);
  const label = relative(await slot("field-label").evaluate(inspect), root);
  const addon = relative(raw.children[0], raw);
  const icon = relative(addon.children[0], addon);
  const initial = await input.inputValue();
  if (
    !source.includes("openOnInputClick") ||
    !source.includes("currentTarget.select()") ||
    !source.includes("autoHighlight") ||
    !field.style.editor ||
    (await input.getAttribute("maxlength")) !== "5"
  )
    throw Error("Unknown time autocomplete");
  const helpers = source.slice(
    source.indexOf("const times ="),
    source.indexOf("function applyTime"),
  );
  const { code } = transformSync(
    helpers + "\nwindow.calendarTime={times,filterTime,formatTimeInput}",
    { loader: "ts", format: "iife" },
  );
  await page.addScriptTag({ content: code });
  const matches = await page.evaluate(() => {
    const { times, filterTime, formatTimeInput } = window.calendarTime;
    const result = { "": times };
    for (let length = 1; length <= 4; length++) {
      for (let i = 0; i < 10 ** length; i++) {
        const digits = String(i).padStart(length, "0");
        const query = formatTimeInput(digits);
        const choices = times.filter((item) => filterTime(item, query));
        if (choices.length) result[query] = choices;
      }
    }
    return result;
  });
  await input.click();
  await settle(page);
  const focus = relative(await slot("input-control").evaluate(inspect), root);
  const popup = slot("autocomplete-popup");
  const panel = relative(await popup.locator("..").evaluate(inspect), raw);
  const list = await slot("autocomplete-list").evaluate(inspect);
  const items = popup.locator("[role=option]");
  if (
    JSON.stringify(await items.allInnerTexts()) !== JSON.stringify(matches[""])
  )
    throw Error("Time options mismatch");
  const row = await items.nth(1).evaluate(inspect);
  await items.nth(1).hover();
  await settle(page);
  const hot = await items.nth(1).evaluate(inspect);
  const line = {
    ...row,
    style: {
      ...row.style,
      height: row.style.line,
      bg: [0, 0, 0, 0],
      border: 0,
    },
    x: [0, row.style.x],
    y: row.style.y,
    w: [0, row.style.width - 2 * row.style.x],
  };
  const gap = panel.y - raw.bounds[3];
  const cap = await popup.evaluate((n) =>
    parseFloat(getComputedStyle(n).maxHeight),
  );
  const gutter =
    (await slot("scroll-area-viewport").evaluate(inspect)).bounds[2] -
    list.bounds[2];
  if (!Number.isFinite(cap) || gap < 0 || hot.style.bg[3] <= row.style.bg[3])
    throw Error("Unexpected time popup");
  panel.y = 0;
  const parts = {
    normal,
    field,
    label,
    addon,
    icon,
    focus,
    panel,
    row,
    hot,
    line,
  };
  for (const n of Object.values(parts)) {
    n.children = [];
    if (!n.x) relative(n, n);
  }
  await input.fill("615");
  await settle(page);
  if (
    (await input.inputValue()) !== "6:15" ||
    (await items.allInnerTexts()).join() !== "06:15"
  )
    throw Error("Time filter changed");
  await input.blur();
  await settle(page);
  if ((await input.inputValue()) !== "06:15")
    throw Error("Time normalization changed");
  await input.click();
  await input.fill(initial);
  await input.blur();
  await page.mouse.move(1, 1200);
  await settle(page);
  return {
    spec: {
      width: root.bounds[2],
      height: root.bounds[3],
      initial,
      matches,
      gap,
      cap,
      gutter,
      pad: list.style.y,
      inset: list.style.x,
    },
    parts,
  };
}

async function calendarField(page, source, inspect, attachIcons) {
  const field = page.locator("main > div > :has(input)");
  const input = field.locator("input");
  const type = await input.getAttribute("type");
  if (
    !["date", "time"].includes(type) ||
    !source.includes('type="' + type + '"')
  )
    throw Error("Unexpected calendar editor");
  const initial = await input.inputValue();
  if (
    type === "date"
      ? initial !== epoch || !source.includes('parse(value, "yyyy-MM-dd"')
      : !source.includes('useState("' + initial + '")') ||
        (await input.getAttribute("step")) !== "1"
  )
    throw Error("Unsupported calendar field binding");
  const frame = await page.locator("main > div").boundingBox();
  async function read() {
    await settle(page);
    const root = boxes(await field.evaluate(inspect));
    for (const n of flat(root)) {
      if (n.style.editor || n.slot === "field-label") n.editorIndex = 0;
    }
    geometry(root, root, root.bounds, root.bounds);
    await attachIcons(field, root);
    return root;
  }
  const base = await read();
  await input.focus();
  const focus = await read();
  // Validate the upstream state binding before choosing the native adapter.
  const date = type === "date";
  const sample = date ? "2024-02-29" : "23:01:59";
  await input.fill(sample);
  await settle(page);
  const selected = page.locator("td[data-selected]");
  if ((await selected.getAttribute("data-day")) !== (date ? sample : epoch))
    throw Error("Calendar field changed the wrong date");
  await selected.locator("button").click();
  await settle(page);
  if (
    (await selected.count()) ||
    (await input.inputValue()) !== (date ? "" : sample)
  )
    throw Error("Unexpected clearing behavior for " + type);
  await input.fill(initial);
  if (!date) await page.locator("td[data-today] button").click();
  await settle(page);
  if ((await selected.getAttribute("data-day")) !== epoch)
    throw Error("Calendar field failed to restore today");
  await input.blur();
  await settle(page);
  return {
    base,
    focus,
    layout: {
      type,
      initial,
      width: frame.width,
      height: frame.height,
      x: base.bounds[0] - frame.x,
      y: base.bounds[1] - frame.y,
    },
  };
}

// Exercise the actual upstream calendar with a deterministic civil day.
// Navigation reveals selected dates that are outside the initial page.
async function defaults(page, source) {
  const mode = source.match(/mode="(single|multiple|range)"/)[1];
  // Dropdown items also have a disabled prop, independent of the calendar's exclusions.
  const excluded = disabledRules(
    source.slice(
      source.includes("captionLayout=") ? source.search(/<Calendar\s/) : 0,
    ),
  );
  const dates = new Set();
  const nav = page.locator("nav button");
  for (const move of source.includes("captionLayout=")
    ? [null]
    : [null, 0, 1, 1, 0]) {
    if (move !== null) {
      await nav.nth(move).evaluate((n) => n.click());
      await settle(page);
    }
    const days = await page.locator("td[data-day]").evaluateAll((ns) =>
      ns.map((n) => ({
        day: n.dataset.day,
        selected: n.dataset.selected !== undefined,
        disabled: n.dataset.disabled !== undefined,
      })),
    );
    for (const { day, selected, disabled } of days) {
      const i = offset(day);
      if (selected) dates.add(i);
      const blocked =
        !!excluded &&
        (excluded.priceDays
          ? i < 0 || i >= excluded.priceDays
          : excluded.beforeToday
            ? i < 0
            : excluded.afterToday
              ? i > 0
              : i <= 0 ||
                excluded.weekdays.includes(new Date(day).getUTCDay()) ||
                excluded.intervals.some(([a, b]) => i >= a && i <= b));
      if (disabled !== blocked) throw Error("Unexpected disabled day " + day);
    }
  }
  const selected = [...dates].sort((a, b) => a - b);
  return {
    mode,
    excluded: excluded?.priceDays ? undefined : excluded,
    initial:
      mode === "range" && selected.length
        ? [selected[0], selected.at(-1)]
        : selected,
  };
}
// Expand the captured DayPicker modifier vocabulary on real grid cells.
// CSS still resolves the combinations, including state-specific hover paint.
function states(table) {
  const cells = [...table.querySelectorAll("td[data-day]")].filter((n) =>
    n.querySelector("button"),
  );
  const today = cells.find((n) => n.hasAttribute("data-today"));
  const outside = cells.find((n) => n.hasAttribute("data-outside"));
  const plain = cells.find(
    (n) => !n.hasAttribute("data-today") && !n.hasAttribute("data-outside"),
  );
  const modifiers = [
    "",
    "rdp-selected",
    "rdp-selected range-start",
    "rdp-selected range-middle",
    "rdp-selected range-end",
    "rdp-selected range-start range-end",
    "rdp-disabled",
  ];
  const shape = (n) =>
    n.className
      .split(" ")
      .filter(
        (c) =>
          ![
            "rdp-selected",
            "rdp-disabled",
            "range-start",
            "range-middle",
            "range-end",
          ].includes(c),
      );
  const base = shape(plain);
  const extra = outside ? shape(outside).filter((c) => !base.includes(c)) : [];
  const dot = shape(today).filter((c) => !base.includes(c));
  return modifiers.concat(modifiers).map((variant, i) => {
    const cell = cells[i],
      button = cell.querySelector("button");
    cell.className = [...base, ...dot, ...(i >= 7 ? extra : []), variant].join(
      " ",
    );
    for (const [key, enabled] of Object.entries({
      today: true,
      selected: variant.includes("selected"),
      disabled: variant.includes("disabled"),
      outside: i >= 7,
    })) {
      if (enabled) cell.dataset[key] = "true";
      else delete cell.dataset[key];
    }
    button.disabled = variant.includes("disabled");
    button.dataset.sample = i;
    return cell.dataset.day;
  });
}
function decorations(button) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d");
  function color(c) {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data];
  }
  const dot = getComputedStyle(button, "::after"),
    fill = getComputedStyle(button.parentElement, "::before");
  const strike =
    getComputedStyle(button).textDecorationLine.includes("line-through");
  let strikeWidths;
  if (strike) {
    // Preserve the actual numeric font features and kerning of the day button.
    const probe = document.createElement("span");
    probe.style.cssText =
      "position:absolute;visibility:hidden;white-space:pre;width:max-content";
    probe.textContent = Array.from({ length: 31 }, (_, i) =>
      String(i + 1),
    ).join(" ");
    button.append(probe);
    const range = document.createRange();
    let offset = 0;
    strikeWidths = probe.textContent.split(" ").map((day) => {
      range.setStart(probe.firstChild, offset);
      range.setEnd(probe.firstChild, offset + day.length);
      offset += day.length + 1;
      return Math.round(range.getBoundingClientRect().width);
    });
    probe.remove();
    if (!strikeWidths.every((n) => n > 0))
      throw Error("Missing calendar digit metrics");
  }
  return {
    hideToday: dot.display === "none" || undefined,
    strikeWidths,
    size: parseFloat(dot.width),
    bottom: parseFloat(dot.bottom),
    color: color(dot.backgroundColor),
    half: fill.backgroundImage.includes("gradient"),
    strike,
  };
}
async function measure(page, id, inspect, attachIcons, source) {
  const cal = page.locator("[data-slot=calendar]");
  const view = await cal.evaluate(inspect);
  geometry(view, view, view.bounds, view.bounds);
  await attachIcons(cal, view);
  const nav = flat(view).find((n) => n.tag === "nav");
  const arrows = (nav ? flat(nav) : []).filter((n) => n.tag === "button");
  for (const [i, n] of arrows.entries()) {
    relative(n, view);
    const el = page.locator("nav button").nth(i);
    await el.hover();
    await settle(page);
    n.hot = await el.evaluate(inspect);
  }
  await page.mouse.move(1, 750);
  const months = view.children[0].children.filter((n) => n.tag !== "nav");
  const week = flat(months[0]).filter((n) => n.tag === "tr");
  const heads = week[0].children.filter((n) => n.text);
  if (
    week.length !== 7 ||
    heads.length !== 7 ||
    arrows.length !== (source.includes("hideNavigation") ? 0 : 2)
  )
    throw Error("Unsupported calendar structure");
  const origin = relative(
    week[1].children.find((n) => n.tag === "td"),
    months[0],
  );
  const number = week[1].children.find((n) => n.tag === "th")?.children[0];
  if (number) relative(number, months[0]);
  heads.forEach((n) => relative(n, months[0]));
  const caption = months[0].children[0];
  const title = caption.children[0];
  const inset = title.bounds[0] - caption.bounds[0];
  const left = caption.style.justify === "flex-start" || inset < 8;
  title.w = [0, caption.bounds[2] - (left ? inset : 0)];
  title.x = [0, caption.bounds[0] - months[0].bounds[0] + (left ? inset : 0)];
  title.y = caption.bounds[1] - months[0].bounds[1];
  if (left) title.style.inlineText = true;
  let divider;
  if (months.length > 1) {
    divider = await cal
      .locator("table")
      .nth(1)
      .evaluate((t) => {
        const s = getComputedStyle(t.parentElement, "::before");
        if (s.content === "none" || s.display === "none") return;
        const box = [s.left, s.top, s.width, s.height].map(parseFloat);
        if (!box.every(Number.isFinite))
          throw Error("Unresolved month divider");
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.fillStyle = s.backgroundColor;
        ctx.fillRect(0, 0, 1, 1);
        return {
          box,
          color: [...ctx.getImageData(0, 0, 1, 1).data],
        };
      });
  }
  const outside = (await cal.locator("td[data-outside] button").count()) > 0;
  const geometrySpec = {
    divider,
    width: view.bounds[2],
    height: view.bounds[3],
    origins: months.map((n) => [
      n.bounds[0] - view.bounds[0],
      n.bounds[1] - view.bounds[1],
    ]),
    first: [origin.x[1], origin.y],
    dx: origin.bounds[2],
    dy: origin.bounds[3],
    outside,
  };
  if (source.includes("disabled={isDateDisabled}")) {
    const empty = week
      .slice(1)
      .find((row) => !flat(row).some((n) => n.tag === "button"));
    if (!empty) throw Error("Expected empty trailing calendar week");
    geometrySpec.emptyWeek = empty.bounds[3];
    geometrySpec.monthGap =
      months[1].bounds[1] > months[0].bounds[1]
        ? months[1].bounds[1] - months[0].bounds[1] - months[0].bounds[3]
        : undefined;
  }
  const table = cal.locator("table").first();
  await table.evaluate(states);
  await settle(page);
  const samples = [];
  const first = await table.evaluate(inspect);
  const cells = flat(first).filter(
    (n) => n.tag === "td" && n.children[0]?.tag === "button",
  );
  for (const el of await table.locator("[data-sample]").all()) {
    const cell = cells[samples.length],
      n = cell.children[0];
    relative(n, cell);
    const decoration = await el.evaluate(decorations);
    if (!decoration.size) throw Error("Missing today indicator");
    if (!decoration.strike) {
      await el.hover({ force: true });
      await settle(page);
      n.hot = await el.evaluate(inspect);
    }
    if (geometrySpec.emptyWeek) {
      n.children = [];
      if (n.hot) n.hot.children = [];
    }
    samples.push({ n, decoration });
  }
  return { geometry: geometrySpec, arrows, heads, number, title, samples };
}

async function pickerField(page, source, inspect) {
  const group = page.locator("main [data-slot=input-group]");
  const input = group.locator("input");
  if (
    (await input.getAttribute("type")) !== "date" ||
    !source.includes('parse(value, "yyyy-MM-dd"')
  )
    throw Error("Unknown picker input");
  const placeholder = await input.evaluate(() =>
    new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
      .formatToParts(new Date())
      .map(({ type, value }) =>
        type === "literal" ? value : type[0].repeat(value.length),
      )
      .join(""),
  );
  async function read() {
    await settle(page);
    const a = boxes(await group.evaluate(inspect));
    await group.evaluate((n) => (n.style.width = "256px"));
    const b = boxes(await group.evaluate(inspect));
    await group.evaluate((n) => n.style.removeProperty("width"));
    geometry(a, b, a.bounds, b.bounds);
    const editor = flat(a).find((n) => n.style.editor);
    editor.editorIndex = 0;
    editor.style.editor.placeholder = placeholder;
    // The trigger has a native portal handler and its own hover state.
    const addon = a.children.find((n) => n.slot === "input-group-addon");
    if (addon.children[0].slot !== "popover-trigger")
      throw Error("Missing date trigger");
    addon.children = [];
    return a;
  }
  const base = await read();
  await input.focus();
  const focus = await read();
  await input.blur();
  await settle(page);
  return {
    base,
    focus,
    layout: {
      type: "date",
      initial: "",
      x: 0,
      y: 0,
      width: base.bounds[2],
      height: base.bounds[3],
    },
  };
}

async function pickerBadges(page, source, button, trigger, inspect) {
  const limit = Number(source.match(/dates\.slice\(0, (\d+)\)/)?.[1]);
  if (!limit || !source.includes("dates.length - " + limit))
    throw Error("Unknown date overflow rule");
  const sample = Array.from({ length: limit + 2 }, (_, i) =>
    page.locator('td[data-day="2026-12-' + (i + 16) + '"] button'),
  );
  for (const day of sample) await day.evaluate((n) => n.click());
  await settle(page);
  const changed = await button.evaluate(inspect);
  const row = relative(changed.children[1], changed);
  const placeholder = relative(trigger.children[1].children[0], trigger);
  const value = relative(row.children[0], row);
  if (
    row.children.length !== limit + 1 ||
    value.text !== "Dec 16" ||
    row.children.at(-1).text !== "+2"
  )
    throw Error("Date badges changed");
  // Resolve proportional advances with the actual badge font and padding.
  const widths = await button
    .locator("[data-slot=badge]")
    .first()
    .evaluate((badge) => {
      const host = document.createElement("div");
      host.style.cssText =
        "display:flex;position:fixed;visibility:hidden;white-space:nowrap;width:max-content";
      const labels = [];
      for (let month = 0; month < 12; month++) {
        for (let day = 1; day <= 31; day++) {
          labels.push(
            new Date(2024, month, day).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
          );
        }
      }
      for (let i = 1; i <= 99; i++) labels.push("+" + i);
      for (const text of labels) {
        const node = badge.cloneNode(false);
        node.textContent = text;
        host.append(node);
      }
      document.body.append(host);
      const widths = Array.from(
        host.children,
        (n) => n.getBoundingClientRect().width,
      );
      host.remove();
      return widths;
    });
  if (Math.abs(widths[11 * 31 + 15] - value.bounds[2]) > 0.01)
    throw Error("Badge width mismatch");
  for (const day of sample) await day.evaluate((n) => n.click());
  await settle(page);
  if ((await button.innerText()) !== placeholder.text)
    throw Error("Multiple picker did not clear");
  return {
    placeholder,
    value,
    badges: {
      limit,
      widths,
      gap: row.style.gap,
      right: trigger.style.pr + trigger.style.border,
    },
  };
}

async function openPicker(page, source, inspect, attachIcons, field) {
  const button = page.locator("main [data-slot=popover-trigger]");
  const popup = page.locator("[data-slot=popover-popup]");
  const format = source.match(
    /format\((?:date(?:\.from)?|selectedDate), "([^"]+)"\)/,
  )?.[1];
  if (!["PPP", "LLL dd, y", "MMM d", "yyyy-MM-dd"].includes(format))
    throw Error("Unsupported picker date format");
  const trigger = await button.evaluate(inspect);
  const trailing = trigger.children[1]?.tag === "svg";
  const index = trailing ? 0 : 1;
  const icon = relative(trigger.children[1 - index], trigger);
  if (icon.tag !== "svg") throw Error("Unsupported picker icon");
  if (trailing) icon.x = [1, icon.x[1] - trigger.bounds[2]];
  const closeOnSelect =
    source.includes("onSelect={handleSelect}") &&
    source.includes("setOpen(false)");
  await attachIcons(button, trigger);
  await button.hover();
  await settle(page);
  const hot = await button.evaluate(inspect);
  await button.click();
  await page.mouse.move(1, 1200);
  await settle(page);
  const open = await button.evaluate(inspect);
  const surface = await popup.evaluate(inspect);
  const body = surface.children[0].children[0];
  const align = await popup.getAttribute("data-align");
  const gap = surface.bounds[1] - trigger.bounds[1] - trigger.bounds[3];
  if (
    align !== (field ? "start" : "center") ||
    gap < 0 ||
    gap > 32 ||
    (await popup.getAttribute("data-side")) !== "bottom"
  )
    throw Error("Picker placement changed");
  let placeholder, value, badges, changedWidth;
  if (field) {
    const input = page.locator("main input");
    await page.locator("td[data-today] button").first().click();
    if ((await input.inputValue()) !== epoch)
      throw Error("Date picker binding changed");
    await page.locator("td[data-today] button").first().click();
    if ((await input.inputValue()) !== "")
      throw Error("Date picker clear changed");
    relative(trigger, field.base);
    relative(open, field.base);
  } else if (format === "MMM d") {
    ({ placeholder, value, badges } = await pickerBadges(
      page,
      source,
      button,
      trigger,
      inspect,
    ));
  } else {
    const today = page
      .locator("td[data-today]:not([data-outside]) button")
      .first();
    await today.click();
    await settle(page);
    const changed = await button.evaluate(inspect);
    changedWidth = changed.bounds[2];
    const initial = trigger.children[index].text.startsWith("Pick ");
    const empty = initial ? trigger : changed,
      populated = initial ? changed : trigger;
    placeholder = relative(empty.children[index], empty);
    value = relative(populated.children[index], populated);
    if (
      !placeholder.text.startsWith("Pick ") ||
      !value.text.includes("14") ||
      (await popup.isVisible()) === closeOnSelect
    )
      throw Error("Unexpected trigger state");
    async function reopen() {
      if (!closeOnSelect) return;
      await button.click();
      await page.mouse.move(1, 1200);
      await settle(page);
    }
    await reopen();
    await today.click();
    await settle(page);
    await reopen();
    if ((await button.innerText()) !== trigger.children[index].text)
      throw Error("Picker reset changed");
    for (const n of [placeholder, value]) {
      n.style.inlineText = true;
      n.w = [1, trailing ? n.bounds[2] - trigger.bounds[2] : -n.x[1]];
    }
  }
  const layout = {
    badges,
    alignOffset: field ? Number(source.match(/alignOffset=\{(-?\d+)\}/)[1]) : 0,
    format,
    align,
    gap,
    x: body.bounds[0] - surface.bounds[0],
    y: body.bounds[1] - surface.bounds[1],
    closeOnSelect,
    controlled: source.includes("month={month}"),
  };
  for (const n of [trigger, hot, open, surface]) {
    n.children = [];
    if (field && (n === trigger || n === open)) continue;
    n.x = [0, 0];
    n.y = 0;
    n.w = [0, n.bounds[2]];
  }
  const label = page.locator("main [data-slot=field-label]");
  let heading;
  if (await label.count()) {
    const parent = await page
      .locator("main [data-slot=field]")
      .evaluate(inspect);
    heading = relative(await label.evaluate(inspect), parent);
    heading.style.inlineText = true;
    layout.top = trigger.bounds[1] - parent.bounds[1];
    // A field can shrink-wrap its trigger. Measure the content-independent
    // width from both the placeholder and the selected date.
    const fixed = trigger.bounds[2] - placeholder.bounds[2];
    if (Math.abs(changedWidth - value.bounds[2] - fixed) < 0.1)
      layout.fixed = fixed;
  }
  return {
    ...(heading ? { heading } : {}),
    trigger,
    hot,
    open,
    surface,
    icon,
    ...(field ? {} : { placeholder, value }),
    layout,
  };
}

export async function captureCalendars(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      /^p-calendar-(1|2|3|5|6|13|14|7|8|9|10|11|12|15|16|17|18|19|20|21|22|23|24|25)$/.test(
        id,
      ) || /^p-date-picker-(1|2|3|4|5|6|7|8|9)$/.test(id),
  );
  const { code, css } = await browserBundle(
    ids,
    'import {flushSync} from "react-dom";const root=createRoot(document.querySelector("main"));window.show=(id,key=id)=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={key}/>))}',
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({
      viewport: { width, height: 1240 },
      timezoneId: "UTC",
    });
    try {
      page.setDefaultTimeout(4000);
      await page.clock.setFixedTime(new Date(epoch + "T12:00:00Z"));
      await page.setContent(
        documentHTML(
          theme,
          faces,
          css +
            "main{display:flex;align-items:flex-start;flex-direction:column}",
        ),
      );
      await page.addScriptTag({ content: code });
      for (const id of ids)
        try {
          await page.mouse.move(width - 1, 1220);
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const source = readFileSync(
            registry + "/particles/" + id + ".tsx",
            "utf8",
          );
          const inputPicker =
            id.startsWith("p-date-picker-") &&
            source.includes("<InputGroupInput")
              ? await pickerField(page, source, inspect)
              : undefined;
          const picker = id.startsWith("p-date-picker-")
            ? await openPicker(page, source, inspect, attachIcons, inputPicker)
            : undefined;
          const prices = pricePlan(source);
          const pricing = prices
            ? await capturePrices(page, id, prices, inspect)
            : undefined;
          const spec = await defaults(page, source);
          if (source.includes("captionLayout="))
            spec.caption = await captureCaption(
              page,
              source,
              inspect,
              attachIcons,
            );
          let reset, startOffset, selectsToday;
          const presets =
            picker?.layout.controlled && !inputPicker
              ? await capturePresets(
                  page,
                  source,
                  inspect,
                  page
                    .locator("[data-slot=popover-viewport] > div > div")
                    .first(),
                )
              : spec.excluded?.afterToday
                ? await capturePresets(page, source, inspect)
                : undefined;
          const field =
            inputPicker ??
            (source.includes("<InputGroupInput")
              ? await calendarField(page, source, inspect, attachIcons)
              : undefined);
          const appointments = source.includes("<ToggleGroup")
            ? await captureAppointments(page, source, inspect)
            : undefined;
          const time = source.includes("<AutocompleteInput")
            ? await captureTime(page, source, inspect, attachIcons)
            : undefined;
          if (!time && !field && !presets && source.includes("month={month}")) {
            const button = page.locator("main > div > button");
            const root = await page.locator("main > div").evaluate(inspect);
            reset = relative(await button.evaluate(inspect), root);
            await button.hover();
            await settle(page);
            reset.hot = await button.evaluate(inspect);
            startOffset = Number(
              source.match(/selectedDay = addDays\(today, (-?\d+)\)/)[1],
            );
            if (spec.initial.length !== 1 || spec.initial[0] !== startOffset)
              throw Error("Unexpected controlled month seed");
            await button.click();
            await settle(page);
            const current = page.locator("td[data-today]");
            selectsToday =
              (await current.getAttribute("data-selected")) !== null;
            if (selectsToday !== source.includes("setDate(today)"))
              throw Error("Unexpected reset behavior");
          }
          const row = (rows[id] = {
            picker,
            time,
            appointments,
            pricing,
            field,
            reset,
            startOffset,
            selectsToday,
            ...spec,
            ...presets,
            ...(await measure(page, id, inspect, attachIcons, source)),
          });
          if (pricing) {
            row.title.unsupported.push(
              "calendar prices / native font and mock random data",
            );
            for (const part of Object.values(pricing.parts))
              row.title.unsupported.push(...part.unsupported);
          }
          if (appointments) {
            row.title.unsupported.push(
              "appointments / native text, scroll fade, keyboard focus and transitions",
            );
            for (const n of [
              appointments.heading,
              appointments.viewport,
              appointments.selected,
              appointments.hot,
              ...appointments.slots,
            ])
              row.title.unsupported.push(...n.unsupported);
          }
          if (time) {
            row.title.unsupported.push(
              "time / native input caret, popup focus and transitions",
            );
            for (const n of Object.values(time.parts))
              row.title.unsupported.push(...n.unsupported);
          }
          if (row.caption) {
            row.title.unsupported.push(
              "calendar caption / popup placement, native text and keyboard focus",
            );
            for (const control of [row.caption.month, row.caption.year]) {
              if (control)
                for (const part of Object.values(control))
                  row.title.unsupported.push(...part.unsupported);
            }
          }
          if (source.includes("md:") && width === 1024) {
            await page.setViewportSize({ width: 700, height: 1240 });
            await page.evaluate((id) => window.show(id, id + "-medium"), id);
            await settle(page);
            const medium = await measure(
              page,
              id,
              inspect,
              attachIcons,
              source,
            );
            row.medium = medium.geometry;
            row.medium.arrows = medium.arrows.map((n) => [n.x[1], n.y]);
            await page.setViewportSize({ width, height: 1240 });
          }
        } catch (e) {
          throw Error(id + " " + theme + width + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((theme) =>
      [390, 1024].map((w) => mode(theme, w)),
    ),
  );
  writeFileSync("dist/calendars.json", JSON.stringify(result));
  return result;
}
