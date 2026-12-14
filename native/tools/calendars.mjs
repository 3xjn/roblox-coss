import { readFileSync, writeFileSync } from "node:fs";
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

function disabledRules(source) {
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
// Exercise the actual upstream calendar with a deterministic civil day.
// Navigation reveals selected dates that are outside the initial page.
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

async function defaults(page, source) {
  const mode = source.match(/mode="(single|multiple|range)"/)[1];
  const excluded = disabledRules(source);
  const dates = new Set();
  const nav = page.locator("nav button");
  for (const move of [null, 0, 1, 1, 0]) {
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
        (excluded.afterToday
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
    excluded,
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
  return {
    size: parseFloat(dot.width),
    bottom: parseFloat(dot.bottom),
    color: color(dot.backgroundColor),
    half: fill.backgroundImage.includes("gradient"),
    strike:
      getComputedStyle(button).textDecorationLine.includes("line-through"),
  };
}
async function measure(page, id, inspect, attachIcons) {
  const cal = page.locator("[data-slot=calendar]");
  const view = await cal.evaluate(inspect);
  geometry(view, view, view.bounds, view.bounds);
  await attachIcons(cal, view);
  const nav = flat(view).find((n) => n.tag === "nav");
  const arrows = flat(nav).filter((n) => n.tag === "button");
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
  if (week.length !== 7 || heads.length !== 7 || arrows.length !== 2)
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
    samples.push({ n, decoration });
  }
  return { geometry: geometrySpec, arrows, heads, number, title, samples };
}

async function openPicker(page, source, inspect, attachIcons) {
  const button = page.locator("main [data-slot=popover-trigger]");
  const popup = page.locator("[data-slot=popover-popup]");
  const format = source.match(/format\(date(?:\.from)?, "([^"]+)"\)/)?.[1];
  if (!["PPP", "LLL dd, y"].includes(format))
    throw Error("Unsupported picker date format");
  const trigger = await button.evaluate(inspect);
  const trailing = trigger.children[1].tag === "svg";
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
    align !== "center" ||
    gap < 0 ||
    gap > 32 ||
    (await popup.getAttribute("data-side")) !== "bottom"
  )
    throw Error("Picker placement changed");
  const today = page
    .locator("td[data-today]:not([data-outside]) button")
    .first();
  await today.click();
  await settle(page);
  const changed = await button.evaluate(inspect);
  const initial = trigger.children[index].text.startsWith("Pick ");
  const empty = initial ? trigger : changed,
    populated = initial ? changed : trigger;
  const placeholder = relative(empty.children[index], empty);
  const value = relative(populated.children[index], populated);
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
  const layout = {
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
    n.x = [0, 0];
    n.y = 0;
    n.w = [0, n.bounds[2]];
  }
  return { trigger, hot, open, surface, icon, placeholder, value, layout };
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
      /^p-calendar-(1|2|3|7|8|9|10|11|12|15|16|17|18|20|21|22|23)$/.test(id) ||
      /^p-date-picker-(1|2|4|6|8|9)$/.test(id),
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
          const picker = id.startsWith("p-date-picker-")
            ? await openPicker(page, source, inspect, attachIcons)
            : undefined;
          const spec = await defaults(page, source);
          let reset, startOffset, selectsToday;
          const presets = picker?.layout.controlled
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
          const field = source.includes("<InputGroupInput")
            ? await calendarField(page, source, inspect, attachIcons)
            : undefined;
          if (!field && !presets && source.includes("month={month}")) {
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
            field,
            reset,
            startOffset,
            selectsToday,
            ...spec,
            ...presets,
            ...(await measure(page, id, inspect, attachIcons)),
          });
          if (source.includes("md:") && width === 1024) {
            await page.setViewportSize({ width: 700, height: 1240 });
            await page.evaluate((id) => window.show(id, id + "-medium"), id);
            await settle(page);
            const medium = await measure(page, id, inspect, attachIcons);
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
