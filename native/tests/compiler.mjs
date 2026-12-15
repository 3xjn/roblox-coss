import assert from "node:assert/strict";
import test from "node:test";
import ts from "typescript";
import { readFileSync, readdirSync } from "node:fs";
import { validate } from "../tools/classes.mjs";
import inline from "../tools/inline.cjs";
import { tipSpec } from "../tools/tips.mjs";
import { visualGrids } from "../tools/visual-grids.mjs";
import { revision } from "../tools/registry.mjs";
import { chromium } from "playwright-core";
import { documentHTML, fonts } from "../tools/browser.mjs";

test("browser references load the pinned Coss variable face, italic and mono", async () => {
  const browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL ?? "chrome",
  });
  try {
    const page = await browser.newPage();
    await page.setContent(documentHTML("dark", await fonts(), ""));
    const result = await page.evaluate(async () => {
      const family = getComputedStyle(document.body).fontFamily;
      const mono = getComputedStyle(document.body)
        .getPropertyValue("--font-mono")
        .split(",")[0];
      return Promise.all(
        ["600 14px " + family, "italic 500 14px " + family, "14px " + mono].map(
          async (font) =>
            (await document.fonts.load(font, "Calendar 123")).map((face) => [
              face.family,
              face.style,
              face.weight,
              face.status,
            ]),
        ),
      );
    });
    assert.deepEqual(result, [
      [["CalSans", "normal", "400 700", "loaded"]],
      [["CalSans", "italic", "400 700", "loaded"]],
      [["PaperMono", "normal", "400", "loaded"]],
    ]);
  } finally {
    await browser.close();
  }
});

test("toast captures preserve measured layers, timers, clicks and replay frames", () => {
  const data = JSON.parse(readFileSync("dist/toasts.json"));
  for (const [mode, groups] of Object.entries(data)) {
    const g = (i) => groups["p-toast-" + i];
    const first = (i) => g(i).buttons[0];
    const view = (i) => first(i).views[0];
    assert.equal(Object.keys(groups).length, 15);
    const bookmark = groups["p-toggle-8"].buttons[0];
    const anchor = bookmark.anchor;
    assert.equal(bookmark.button.slot, "toggle");
    assert.equal(anchor.tip.text, "Bookmark this");
    assert.equal(anchor.pressedTip.text, "Remove bookmark");
    assert.equal(bookmark.views[0].title.text, "Bookmarked!");
    assert.equal(bookmark.views[0].timeout, 2);
    assert.ok(anchor.icon.runs.length && anchor.pressedIcon.runs.length);
    assert.notDeepEqual(anchor.pressed.style.bg, bookmark.button.style.bg);
    assert.ok(anchor.pressed.hot);
    const job = groups["p-button-40"].buttons[0];
    assert.equal(job.delay, 4);
    assert.equal(job.threshold, 0.2);
    assert.equal(job.download.tip.text, "Cancel");
    assert.equal(job.download.tip.hint.delay, 0);
    assert.equal(job.download.period, 1);
    assert.equal(job.download.tick, 0.3);
    assert.equal(job.download.cap, 99);
    assert.ok(
      job.download.cancelIcon.runs.length && job.download.loading.runs.length,
    );
    assert.deepEqual(
      job.views.map((v) => v.title.text),
      ["Generating report…", "Failed to generate report", "Cancelled"],
    );
    for (const i of [7, 8, 12, 13]) {
      const { anchor: a } = first(i);
      assert.equal(a.gap, i < 10 ? 4 : 6);
      assert.equal(a.scale, 0.98);
      assert.equal(a.duration, 0.15);
      assert.deepEqual(a.curve, [0.4, 0, 0.2, 1]);
      assert.equal(view(i).timeout, i === 8 ? 5 : 2);
      assert.equal(view(i).box.style.height, i === 8 ? 88 : 26);
      if (i !== 8) {
        assert.ok(a.icon.runs.length);
        assert.equal(a.tip.hint.delay, i === 7 ? 0.6 : 0);
      }
    }
    assert.equal(first(7).anchor.copy, "https://coss.com");
    assert.ok(first(7).anchor.manualSize.style.width > view(7).box.style.width);
    assert.equal(first(8).delay, 2);
    assert.equal(first(8).anchor.busyLabel.text, "Submitting…");
    assert.equal(view(12).replay.duration, 0.32);
    assert.equal(view(13).replay.duration, 0.28);
    assert.equal(g(1).stack.inset, mode.endsWith("wide") ? 32 : 16);
    assert.deepEqual(
      [g(1).stack.gap, g(1).stack.expandedGap, g(1).stack.limit],
      [12, 12, 3],
    );
    assert.equal(g(1).layers.length, 3);
    assert.deepEqual(g(1).stack.curve, [0.22, 1, 0.36, 1]);
    assert.equal(first(1).views[1].description, undefined);
    assert.equal(first(1).views[1].box.style.height, 46);
    assert.equal(first(9).delay, 4);
    assert.equal(first(9).threshold, 0.2);
    assert.equal(first(9).download.tick, 0.3);
    assert.equal(first(9).download.cap, 99);
    assert.ok(first(9).download.icon.runs.length);
    assert.equal(first(9).download.loading.text, "Loading…");
    assert.deepEqual(
      first(9).views.map((v) => v.title.text),
      [
        "Generating report…",
        "Failed to generate report",
        "Download started",
        "Cancelled",
      ],
    );
    assert.equal(view(9).action.text, "Cancel");
    assert.ok(
      first(9)
        .views.slice(1)
        .every((v) => v.timeout === 5 && !v.action),
    );
    assert.equal(view(1).timeout, 5);
    assert.equal(view(1).box.style.height, 68);
    assert.deepEqual(
      g(2).buttons.map((b) => b.button.text),
      ["Success Toast", "Error Toast", "Info Toast", "Warning Toast"],
    );
    assert.ok(g(2).buttons.every((b) => b.views[0].icon.runs.length));
    assert.equal(view(3).timeout, 0);
    assert.equal(view(3).period, 1);
    assert.equal(view(4).action.text, "Undo");
    assert.equal(first(4).views[1].title.text, "Action undone");
    assert.equal(first(5).delay, 2);
    assert.equal(first(5).threshold, 0.3);
    assert.equal(first(5).views.length, 3);
    assert.equal(first(6).views.length, 4);
    assert.ok(first(6).views[3].description.text.includes("\n"));
    assert.equal(view(10).replay.frames[1][1], 1.025);
    assert.equal(view(11).replay.frames[1][2], -3);
    assert.notEqual(view(10).dedup, view(11).dedup);
  }
});

test("compact timezone lists preserve multiline options and original values", () => {
  for (const [file, ids] of [
    ["selects", ["p-select-13"]],
    ["combobox", ["p-combobox-16", "p-combobox-17"]],
  ]) {
    const data = JSON.parse(readFileSync("dist/" + file + ".json"));
    for (const [mode, groups] of Object.entries(data))
      for (const id of ids) {
        const g = groups[id];
        const rows = g.panel.style.wrappedRows ?? [];
        assert.equal(rows.length, mode.endsWith("compact") ? 1 : 0);
        for (const { index, height, lines } of rows) {
          assert.equal(height, 56);
          assert.deepEqual(lines, [
            "(GMT-6) America/North Dakota/New",
            "Salem",
          ]);
          assert.equal(
            lines.join(" "),
            g.zones?.[index] ?? g.spec.zones[index][0],
          );
        }
      }
  }
});

test("pinned tooltip props override the UI and Base UI defaults", () => {
  assert.equal(tipSpec("p-toolbar-1").gap, 8);
  assert.equal(tipSpec("p-switch-7").delay, 0);
  for (const file of ["actions", "toggle-groups", "fields", "tabs", "radios"]) {
    const samples = JSON.parse(readFileSync("dist/" + file + ".json"));
    for (const mode of Object.values(samples)) {
      for (const [id, group] of Object.entries(mode)) {
        function check(n) {
          if (!n || typeof n !== "object") return;
          if (n.slot === "tooltip-popup")
            assert.deepEqual(n.hint, tipSpec(id), id);
          Object.values(n).forEach(check);
        }
        check(group);
      }
    }
  }
});

test("tooltip probes retain popup content, provider timing and placement", () => {
  for (const [file, demos] of Object.entries({
    actions: {
      "p-tooltip-1": ["Helpful hint"],
      "p-tooltip-4": [
        "Copy shareable link",
        "Share via email",
        "Share to social media",
      ],
    },
    "toggle-groups": {
      "p-tooltip-2": ["Bold", "Italic", "Underline"],
      "p-tooltip-3": [
        "Make text bold",
        "Apply italic formatting to text",
        "Underline text",
      ],
    },
    fields: {
      "p-input-group-21": ["Enter your username"],
      "p-input-group-28": ["Attach file", "Insert image"],
      "p-input-group-29": ["Record voice message", "Send"],
    },
  })) {
    const samples = JSON.parse(readFileSync("dist/" + file + ".json"));
    for (const mode of [
      "lightwide",
      "darkwide",
      "lightcompact",
      "darkcompact",
    ]) {
      for (const [id, texts] of Object.entries(demos)) {
        const seen = new Set();
        function walk(n) {
          if (!n || typeof n !== "object") return;
          if (n.slot === "tooltip-popup") {
            assert.deepEqual(n.hint, {
              side: id === "p-tooltip-4" ? "right" : "top",
              delay: 0.6,
              timeout: [
                "p-tooltip-1",
                "p-input-group-21",
                "p-input-group-29",
              ].includes(id)
                ? 0
                : 0.4,
              gap: 4,
            });
            seen.add(n.text);
          }
          Object.values(n).forEach(walk);
        }
        walk(samples[mode][id]);
        assert.deepEqual([...seen], texts, mode + " " + id);
      }
    }
  }
});

test("weekly availability shares handlers but retains each responsive structure", () => {
  const { module, cases, views } = JSON.parse(
    readFileSync("dist/schedules.json"),
  );
  assert.equal(
    readFileSync("src/components/generated/schedule.ts", "utf8"),
    module,
  );
  const ids = ["p-switch-7", "p-switch-8", "p-switch-9"];
  assert.deepEqual(Object.keys(cases), ids);
  for (const id of ids) {
    assert.deepEqual(cases[id], cases[ids[0]]);
    const steps = cases[id];
    assert.equal(steps.length, 9);
    assert.equal(steps[0].days[1].ranges.length, 4);
    assert.equal(steps[1].days[0].enabled, false);
    assert.equal(steps[4].options.length, 95);
    assert.equal(steps[5].options[0], "5:30 PM");
    assert.deepEqual(steps[6].days[6].ranges, steps[6].days[0].ranges);
    assert.equal(steps.at(-1).days[0].disabled, true);
    for (const theme of ["dark", "light"]) {
      for (const [mode, y] of [
        ["wide", 0],
        ["medium", 44],
        ["compact", 48],
      ]) {
        const { children: days, popups } = views[theme + mode][id];
        const compact = mode === "compact";
        assert.equal(popups.time.gap, 4);
        assert.equal(popups.copy.gap, 4);
        assert.equal(popups.time.w[1], compact ? 252 : 228);
        assert.equal(popups.copy.w[1], 176);
        assert.equal(popups.search.style.ring.width, 3);
        assert.equal(popups.thumb.w[1], 6);
        assert.equal(popups.editor.style.editor.placeholder, "Search time");
        assert.equal(popups.empty.text, "No times found.");
        assert.equal(popups.item.style.height, compact ? 32 : 28);
        assert.ok(popups.hot.style.bg[3] > popups.item.style.bg[3]);
        assert.ok(
          popups.applyDisabled.style.opacity < popups.apply.style.opacity,
        );
        assert.ok(
          popups.glass.runs.length &&
            popups.mark.runs.length &&
            popups.tick.runs.length,
        );
        assert.equal(days.length, 7);
        assert.equal(days[0].children[1].y, y);
        assert.equal(days[0].children[0].children[0].slot, "switch");
        const range = days[0].children[1].children[0].children[0];
        const first = range.children[0];
        assert.equal(
          first.slot,
          id === "p-switch-7" ? "combobox-trigger" : "group",
        );
        if (id === "p-switch-9") assert.equal(first.children[0].text, "From");
      }
    }
  }
});

test("calendar compiler captures day modifiers, initial values, geometry and navigation", () => {
  const data = JSON.parse(readFileSync("dist/calendars.json"));
  const expected = {
    1: [0],
    2: [0],
    3: [0, 7],
    4: [0],
    5: [0],
    6: [0],
    13: [0],
    14: [0],
    7: [],
    8: [-17, 2, 6, 8],
    9: [0],
    10: [0, 3],
    11: [0],
    12: [0],
    15: [-28],
    16: [-28],
    17: [0],
    18: [0],
    19: [0],
    20: [0],
    21: [-6, 0],
    22: [0, 25],
    23: [0, 48],
    24: [0],
    25: [0],
  };
  for (const [mode, entries] of Object.entries(data)) {
    const compact = mode.endsWith("compact");
    assert.equal(Object.keys(entries).length, Object.keys(expected).length + 9);
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const g = entries["p-date-picker-" + n];
      const { trigger, icon, layout, placeholder, surface, value } = g.picker;
      const range = n === 2 || n === 9;
      assert.deepEqual(g.initial, n === 4 ? [0] : []);
      assert.equal(g.mode, range ? "range" : n === 7 ? "multiple" : "single");
      assert.equal(g.geometry.origins.length, n === 9 ? 2 : 1);
      assert.equal(g.geometry.divider, undefined);
      assert.ok(icon.runs.length);
      if (n === 5) {
        assert.equal(layout.align, "start");
        assert.equal(layout.alignOffset, -4);
        assert.equal(layout.gap, 8);
        assert.equal(g.field.layout.type, "date");
        assert.deepEqual(g.field.base.w, [1, 0]);
        assert.equal(
          g.field.focus.children[0].style.editor.placeholder,
          "mm/dd/yyyy",
        );
        assert.equal(layout.format, "yyyy-MM-dd");
        assert.ok(layout.controlled);
        continue;
      }
      assert.equal(trigger.bounds[3], compact ? 36 : 32);
      if (n === 7) {
        assert.equal(placeholder.text, "Pick dates");
        assert.equal(layout.format, "MMM d");
        assert.equal(layout.badges.limit, 3);
        assert.equal(layout.badges.gap, 4);
        assert.equal(layout.badges.widths.length, 471);
        assert.equal(layout.badges.widths[11 * 31 + 15], value.bounds[2]);
        continue;
      }
      assert.equal(
        placeholder.text,
        range ? "Pick a date range" : "Pick a date",
      );
      assert.equal(value.text, range ? "Dec 14, 2026" : "December 14th, 2026");
      assert.equal(layout.format, range ? "LLL dd, y" : "PPP");
      assert.equal(layout.gap, 4);
      assert.equal(layout.align, "center");
      assert.equal(
        surface.bounds[3],
        (g.panel ?? g.geometry).height + 2 * layout.y,
      );
      assert.equal(layout.controlled, n === 4);
      assert.equal(layout.closeOnSelect, n === 6);
      assert.equal(icon.x[0], n === 8 ? 1 : 0);
      if (n === 4) {
        assert.deepEqual(
          g.panel.choices.map(([d]) => d.days),
          [0, 1, 3, 7],
        );
        assert.equal(g.panel.x === 0, compact);
      }
    }
    const native = entries["p-calendar-4"].caption;
    assert.equal(native.spec.start, 1930 * 12);
    assert.equal(native.spec.end, 2030 * 12 + 11);
    assert.equal(native.spec.center, compact ? 140 : 126);
    assert.equal(native.spec.gap, 6);
    assert.deepEqual(
      native.spec.months,
      "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
    );
    for (const key of ["month", "year"]) {
      const { normal, focus, icon, panel, row, hot } = native[key];
      const layout = native.spec[key];
      assert.equal(layout.widths.length, key === "month" ? 12 : 101);
      assert.equal(layout.widths[key === "month" ? 11 : 96], normal.w[1]);
      assert.ok(new Set(layout.widths).size > 1);
      assert.equal(icon.x[1], normal.w[1] + layout.inset);
      assert.ok(icon.runs.length);
      assert.equal(focus.style.ring.width, 3);
      assert.equal(panel.w[0], 1);
      assert.ok(
        panel.unsupported.some((s) => s.includes("operating system popup")),
      );
      assert.notDeepEqual(row.style.bg, hot.style.bg);
    }
    for (const n of [5, 14]) {
      const { arrows, caption: c } = entries["p-calendar-" + n];
      assert.equal(arrows.length, n === 5 ? 2 : 0);
      assert.equal(c.spec.start, n === 5 ? 1930 * 12 : 1980 * 12 + 6);
      assert.equal(c.spec.end, n === 5 ? 2030 * 12 + 11 : undefined);
      assert.equal(c.spec.throughDecember, n === 14);
      assert.equal(c.spec.months.length, 12);
      for (const key of ["month", "year"]) {
        const s = c[key];
        assert.equal(s.value.text, key === "year" ? "2026" : "Dec");
        assert.ok(c.spec[key].align);
        assert.ok(
          s.icon.runs.length &&
            s.mark.runs.length &&
            s.upIcon.runs.length &&
            s.downIcon.runs.length,
        );
        assert.ok(s.hot.style.bg[3] > s.row.style.bg[3]);
        assert.equal(
          s.panel.style.height,
          2 * (s.panel.style.border + s.row.y) +
            (key === "month" ? 12 : n === 5 ? 101 : 47) * s.row.style.height,
        );
      }
    }
    for (const id of ["p-calendar-6", "p-calendar-13", "p-date-picker-3"]) {
      const g = entries[id],
        c = g.caption;
      const picker = !!g.picker;
      assert.equal(c.spec.start, (picker ? 1900 : 1930) * 12);
      assert.equal(c.spec.end, picker ? undefined : 2030 * 12 + 11);
      if (picker) {
        assert.equal(g.picker.heading.text, "Start date");
        assert.equal(g.picker.layout.top, compact ? 26 : 24);
        assert.equal(g.picker.layout.fixed, compact ? 46 : 44);
      }
      if (id === "p-calendar-13") assert.equal(c.label.text, "Dec");
      else
        assert.deepEqual(
          c.spec.months,
          "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),
        );
      for (const k of c.month ? ["month", "year"] : ["year"]) {
        const control = c[k];
        assert.equal(
          control.field.style.editor.value,
          k === "year" ? "2026" : "Dec",
        );
        assert.equal(control.empty.text, "No items found.");
        assert.equal(control.normal.style.border, 1);
        assert.equal(control.focus.style.ring.width, 3);
        assert.ok(control.icon.runs.length && control.check.runs.length);
        assert.ok(control.hot.style.bg[3] > control.row.style.bg[3]);
        assert.ok(c.spec[k].cap > 0 && c.spec[k].gap > 0);
      }
    }
    for (const [number, days] of Object.entries(expected)) {
      const calendar = entries["p-calendar-" + number];
      assert.deepEqual(calendar.initial, days);
      if (+number === 19) {
        const { spec, viewport, slots, selected, heading } =
          calendar.appointments;
        assert.deepEqual(calendar.excluded, { beforeToday: true });
        const [width, height] = visualGrids(mode).calendars;
        assert.ok(
          spec.width <= width && spec.height <= height,
          "appointment fixture clipped",
        );
        assert.equal(heading.text, "Monday, 14");
        assert.equal(slots.length, 18);
        assert.deepEqual(
          slots.filter((n) => n.disabled).map((n) => n.text),
          ["09:00", "09:30", "12:00", "14:30", "15:00"],
        );
        assert.equal(slots[0].y === slots[1].y, compact);
        assert.equal(slots[0].x[1] === slots[1].x[1], !compact);
        assert.equal(viewport.y > 0, compact);
        assert.equal(viewport.scroll.width, 0);
        assert.ok(viewport.scroll.height > viewport.style.height);
        assert.ok(viewport.scroll.fade > 0);
        assert.equal(spec.divider.box[compact ? 3 : 2], 1);
        assert.notDeepEqual(selected.style.bg, slots[2].style.bg);
      }
      if (+number === 25) {
        const { spec, parts } = calendar.time;
        assert.equal(spec.initial, "12:00");
        assert.equal(parts.label.text, "Enter time");
        assert.equal(parts.field.style.editor.placeholder, "HH:mm");
        assert.equal(parts.normal.y, calendar.geometry.height + 8);
        assert.equal(spec.height, parts.normal.y + parts.normal.style.height);
        assert.ok(parts.icon.runs.length && parts.focus.style.ring.width);
        assert.ok(parts.hot.style.bg[3] > parts.row.style.bg[3]);
        assert.equal(spec.matches[""].length, 96);
        assert.deepEqual(spec.matches["61"], ["06:15"]);
        assert.deepEqual(spec.matches["6:15"], ["06:15"]);
        assert.deepEqual(spec.matches["23:45"], ["23:45"]);
        assert.equal(spec.matches["9999"], undefined);
        assert.equal(spec.matches["12:34"], undefined);
      }
      if (+number === 15 || +number === 16) {
        assert.equal(calendar.startOffset, -28);
        assert.equal(calendar.selectsToday, +number === 16);
        assert.equal(
          calendar.reset.text,
          +number === 16 ? "Today" : "Current month",
        );
        assert.equal(calendar.reset.y, calendar.geometry.height + 8);
        assert.ok(calendar.reset.hot);
      }
      if (+number === 17 || +number === 18) {
        const { base, focus, layout } = calendar.field;
        const date = +number === 17;
        assert.equal(layout.type, date ? "date" : "time");
        assert.equal(layout.initial, date ? "2026-12-14" : "12:00:00");
        assert.equal(layout.y, calendar.geometry.height + 8);
        assert.equal(layout.width, calendar.geometry.width);
        assert.equal(layout.height, layout.y + base.bounds[3]);
        assert.equal(base.children[0].text, date ? "Enter date" : "Enter time");
        for (const tree of [base, focus]) {
          const input = tree.children[1].children[0];
          assert.equal(input.editorIndex, 0);
          assert.equal(input.style.editor.value, layout.initial);
          assert.equal(input.x[1], compact ? 26 : 24);
        }
        assert.equal(focus.children[1].style.ring.width, 3);
      }
      if (+number === 20 || +number === 21) {
        const range = +number === 21;
        assert.equal(calendar.excluded.afterToday, true);
        assert.deepEqual(
          calendar.presets.map((n) => n.text),
          range
            ? [
                "Today",
                "Yesterday",
                "Last 7 days",
                "Last 30 days",
                "Month to date",
                "Last month",
                "Year to date",
                "Last year",
              ]
            : ["Today", "Yesterday", "Last week", "Last month", "Last year"],
        );
        assert.ok(calendar.presets.every((n) => n.hot && n.style.inlineText));
        const { choices, x, divider } = calendar.panel;
        assert.equal(x === 0, compact);
        assert.equal(divider.box[compact ? 3 : 2], 1);
        assert.equal(choices[2][0].days, range ? -6 : -7);
        assert.equal(choices.at(-1)[0].months, -12);
        if (range)
          assert.deepEqual(
            choices[5].map((n) => n.edge),
            ["startOfMonth", "endOfMonth"],
          );
      }
      const multipleMonths = [22, 23, 24].includes(+number);
      if (+number === 24) {
        const { plan, parts } = calendar.pricing;
        assert.deepEqual(plan, {
          min: 80,
          max: 200,
          threshold: 100,
          days: 180,
          prefix: "$",
          top: compact ? 4 : 6,
          height: compact ? 24 : 20,
        });
        const [width, height] = visualGrids(mode)["calendar-pages"];
        assert.ok(
          calendar.geometry.width <= width &&
            calendar.geometry.height <= height,
        );
        assert.equal(calendar.geometry.height, compact ? 790 : 376);
        assert.equal(calendar.geometry.emptyWeek, compact ? 40 : 36);
        assert.equal(calendar.geometry.dy, 50);
        assert.equal(calendar.geometry.monthGap, compact ? 32 : undefined);
        if (!compact) assert.equal(calendar.medium.monthGap, 32);
        assert.ok(calendar.samples.every((n) => n.decoration.hideToday));
        assert.notDeepEqual(parts.low.style.text, parts.normal.style.text);
        assert.equal(parts.lowSelected.style.text[3], 255);
        assert.equal(parts.normalSelected.style.text[3], 179);
        assert.equal(parts.normal.y, plan.top + plan.height);
        assert.equal(parts.normal.style.size, 12);
      }
      if (multipleMonths)
        assert.ok(calendar.geometry.divider.box.every(Number.isFinite));
      assert.equal(calendar.geometry.outside, !multipleMonths);
      assert.equal(
        calendar.geometry.dx,
        +number === 24 ? 48 : (compact ? 40 : 36) + (+number === 2 ? 4 : 0),
      );
      assert.equal(
        calendar.geometry.origins.length,
        multipleMonths ? (+number === 23 ? 3 : 2) : 1,
      );
      assert.equal(calendar.samples.length, 14);
      assert.deepEqual(
        calendar.heads.map((n) => n.text),
        ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
      );
      assert.ok(
        calendar.arrows.every((n) => n.children[0].runs.length && n.hot),
      );
      assert.equal(calendar.samples[6].decoration.strike, true);
      const widths = calendar.samples[6].decoration.strikeWidths;
      assert.equal(widths.length, 31);
      assert.ok(widths.every((w) => Number.isInteger(w) && w > 0));
      assert.ok(widths[10] < widths[19], "day 11 should be narrower than 20");
      assert.ok(
        calendar.samples.every(({ decoration }) => decoration.size === 3),
      );
      assert.equal(calendar.samples[0].n.style.bg[3], 0);
      assert.equal(calendar.samples[1].n.style.bg[3], 255);
      assert.ok(calendar.samples[0].n.hot.style.bg[3] > 0);
      assert.equal(!!calendar.number, +number === 12);
    }
    assert.deepEqual(entries["p-calendar-7"].excluded, {
      weekdays: [0, 6],
      intervals: [
        [14, 16],
        [23, 24],
      ],
    });
    if (!compact) {
      const layout = entries["p-calendar-23"].medium;
      assert.equal(layout.outside, false);
      assert.ok(layout.origins[2][1] > 0);
      assert.equal(layout.dx, 36);
    }
  }
});
test("avatars preserve source textures, fallback geometry, overlap and hints", () => {
  const data = JSON.parse(readFileSync("dist/actions.json"));
  const pins = JSON.parse(readFileSync("tools/avatar-assets.json"));
  const flat = (n) => [n, ...n.children.flatMap(flat)];
  for (const mode of Object.values(data)) {
    let photos = 0;
    for (let i = 1; i <= 21; i++) {
      const root = mode["p-avatar-" + i].views[0];
      const nodes = flat(root);
      assert.ok(!nodes.some((n) => n.screenReaderOnly));
      for (const n of nodes.filter((n) => n.photo)) {
        const p = n.photo;
        assert.equal(p.digest, pins[p.url]);
        assert.equal(n.slot, "avatar-fallback");
        assert.ok(n.text.length);
        assert.equal(n.bounds[2], p.size);
        assert.equal(
          Buffer.from(p.pixels, "base64").length,
          p.size * p.size * 4,
        );
        photos++;
      }
      if (root.slot === "avatar-group") {
        const items = root.children;
        assert.ok(
          items.slice(1).every((n) => n.style.ring.width === n.bounds[2] / 16),
        );
        assert.equal(items[0].bounds[0] === 0, i === 15 || i === 16);
      }
      if (i === 21)
        assert.deepEqual(
          nodes
            .filter((n) => n.tip)
            .sort((a, b) => a.action - b.action)
            .map((n) => n.tip.text),
          ["Frida Kahlo", "Nadia Ekman", "Eli Wren"],
        );
    }
    const verified = flat(mode["p-avatar-12"].views[0]).filter(
      (n) => n.tag === "svg",
    );
    assert.deepEqual(
      verified.map((n) => n.stack),
      [1, 2, 3],
    );
    assert.deepEqual(verified[0].style.text, verified[2].style.text);
    assert.notDeepEqual(verified[0].style.text, verified[1].style.text);
    assert.equal(photos, 38);
    assert.equal(mode["p-avatar-18"].href, "#people");
  }
});

test("interactive actions preserve browser branches, icon transforms and loading time", () => {
  const samples = JSON.parse(readFileSync("dist/actions.json"));
  const tree = (n) => [n, ...n.children.flatMap(tree)];
  for (const mode of ["lightwide", "darkwide", "lightcompact", "darkcompact"]) {
    const groups = samples[mode];
    assert.equal(Object.keys(groups).length, 44);
    for (const id of ["p-button-35", "p-button-36"]) {
      const group = groups[id];
      assert.equal(group.kind, "copy");
      assert.equal(group.copy, "Text copied!");
      assert.equal(group.delay, 2);
      const masks = group.views.map(
        (v) => tree(v).find((n) => n.tag === "svg").runs,
      );
      assert.notDeepEqual(masks[0], masks[1]);
    }
    const cards = groups["p-skeleton-1"];
    assert.deepEqual(cards.delays, [3, 4, 3.4]);
    assert.deepEqual(groups["p-skeleton-2"].delays, []);
    for (const id of ["p-skeleton-1", "p-skeleton-2"]) {
      const g = groups[id];
      const strips = tree(g.views[0]).filter((n) => n.sweep);
      assert.equal(strips.length, id === "p-skeleton-1" ? 15 : 5);
      assert.equal(g.maxWidth, 368);
      assert.equal(g.animation.period, 2);
      assert.equal(g.animation.delay, -1);
      assert.equal(g.animation.angle, 30);
      assert.equal(g.animation.color[3], mode.startsWith("light") ? 163 : 10);
    }
    const loaded = tree(cards.views[1]);
    assert.equal(loaded.filter((n) => n.photo).length, 3);
    assert.equal(loaded.filter((n) => n.action).length, 3);
    assert.ok(
      loaded.some(
        (n) => n.text === (mode.endsWith("compact") ? "15k" : "15k followers"),
      ),
    );
    const view = (id, i = 0) => groups["p-button-" + id].views[i];
    for (const group of Object.values(groups)) {
      assert.equal(
        group.views.length,
        ["toggle", "timed", "copy"].includes(group.kind) || group.delays?.length
          ? 2
          : 1,
      );
      for (const v of group.views) {
        for (const node of tree(v)) {
          if (node.action && !node.disabled) assert.ok(node.hot && node.down);
          if (node.tag === "svg") assert.ok(node.runs.length);
        }
      }
    }
    assert.equal(groups["p-badge-12"].href, "/");
    assert.equal(groups["p-button-17"].href, "/");
    const dark = mode.startsWith("dark");
    const outline = view(36);
    assert.equal(outline.style.rim.top, dark);
    assert.equal(outline.style.rim.color[3], dark ? 15 : 10);
    assert.equal(outline.down.style.rim?.color[3], dark ? 5 : undefined);
    assert.equal(view(17).style.rim.inset, 1);
    assert.deepEqual(view(17).style.rim.color, [255, 255, 255, 41]);
    assert.deepEqual(view(17).down.style.rim.color, [0, 0, 0, 20]);
    assert.equal(groups["p-badge-20"].kind, "remove");
    assert.equal(groups["p-spinner-1"].views[0].period, 1);
    assert.ok(
      groups["p-badge-19"].views[0].style.width >
        groups["p-badge-19"].views[1].style.width,
    );
    assert.equal(view(18).composite, 0.36);
    assert.equal(view(18).style.opacity, 1);
    assert.equal(
      view(18).children.find((n) => n.tag === "#text").style.opacity,
      1,
    );
    assert.equal(tree(view(22)).filter((n) => n.action).length, 4);
    assert.deepEqual(
      [0, 1].map((i) => tree(view(26, i)).at(-1).text),
      ["729", "730"],
    );
    assert.equal(view(37, 1).children[0].style.rotation, 135);
    const paths = (i) => view(39, i).children[0].children;
    assert.deepEqual(
      paths(1).map((n) => n.style.rotation),
      [315, 45, 135],
    );
    assert.deepEqual(
      paths(1).map((n) => n.motion),
      [0, 0, 0],
    );
    assert.equal(
      paths(0)[2].motion,
      (7 * view(39).children[0].style.width) / 24,
    );
    assert.ok(
      view(41, 1).disabled && tree(view(41, 1)).some((n) => n.period === 1),
    );
    assert.equal(groups["p-button-41"].delay, 1);
  }
});

test("Field wrappers compile with the behavior and geometry of their controls", () => {
  const read = (name) => JSON.parse(readFileSync("dist/" + name + ".json"));
  const inventory = read("registry").examples;
  const generated = ["pickers", "selections", "fields"]
    .map((name) =>
      readFileSync("src/components/generated/" + name + ".tsx", "utf8"),
    )
    .join("\n");
  const sources = {
    7: "autocomplete",
    8: "combobox",
    9: "combobox",
    11: "selects",
    12: "binary",
    13: "check-groups",
    14: "radios",
    15: "binary",
    16: "sliders",
    17: "numbers",
  };
  for (const [index, file] of Object.entries(sources)) {
    const id = "p-field-" + index;
    assert.ok(inventory[id].components.includes("field"));
    assert.equal(
      generated.split('["' + id + '",Field' + index + "]").length,
      2,
      id,
    );
    const data = read(file);
    for (const mode of [
      "darkwide",
      "lightwide",
      "darkcompact",
      "lightcompact",
    ]) {
      const group = data[mode][id];
      assert.ok(group, mode + " " + id);
      if (+index <= 9) {
        assert.equal(group.label.text, "Fruits");
        assert.equal(
          group.description.text,
          index === "9" ? "Select multiple items." : "Select a item.",
        );
        assert.ok(
          group.description.y >= group.normal.y + group.normal.style.height,
        );
        if (index === "9")
          assert.deepEqual(group.spec.defaults, ["Apple", "Strawberry"]);
      }
      if (index === "11")
        assert.deepEqual(
          group.decor.map((n) => n.text),
          ["Country", "This is an optional field"],
        );
      if (index === "16") assert.deepEqual(group.specs[0].initial, [50]);
      if (index === "17") assert.equal(group.specs[0].initial, 1);
    }
  }
});

test("flight tables preserve all pages and both orders of each column", () => {
  const data = JSON.parse(readFileSync("dist/flights.json"));
  for (const mode of ["lightcompact", "darkcompact", "lightwide", "darkwide"]) {
    for (const name of ["p-table-4", "p-table-8"]) {
      const { records, select, footer, orders, initial } = data[mode][name];
      assert.equal(initial, 2);
      assert.equal(footer.length, 3);
      assert.deepEqual(
        select.rows.map((n) => n.label),
        ["1-10", "11-20", "21-30"],
      );
      const codes = records.map((r) => r.children[0].children[0].text);
      assert.equal(new Set(codes).size, 30);
      const times = records.map((r) => r.children[1].children[0]);
      const cancelled = times.find((t) => t.style.strikeColor);
      assert.equal(cancelled.children[0].style.opacity, 0.5);
      assert.deepEqual(
        cancelled.children[0].children[0].style.bg,
        cancelled.style.strikeColor,
      );
      for (const t of times) {
        const [, left, , right] = t.children;
        assert.equal(left.children[0].x[1], 0);
        assert.equal(
          right.children[0].x[1],
          right.style.width - right.style.connector.diameter,
        );
        assert.ok(left.children.length > 1 && right.children.length > 1);
      }
      const indices = Array.from({ length: 30 }, (_, i) => i);
      assert.deepEqual(orders[initial], indices);
      for (const order of orders)
        assert.deepEqual(
          [...order].sort((a, b) => a - b),
          indices,
        );
      assert.deepEqual(
        orders.map((order) => codes[order[0]]),
        [
          "AA1234",
          "4U9012",
          "WN4567",
          "TP9012",
          "NK8901",
          "YX5678",
          "FX0123",
          "AA1234",
          "AA1234",
          "SW3456",
          "LX7890",
          "VS3456",
        ],
      );
    }
  }
});

test("all upstream combobox examples compile with ordered selections and measured wrapping", () => {
  const data = JSON.parse(readFileSync("dist/combobox.json"));
  const registry = JSON.parse(readFileSync("dist/registry.json"));
  const ids = Object.keys(registry.examples)
    .filter((id) => /^p-combobox-\d+$/.test(id))
    .sort();
  const jsx = readFileSync("src/components/generated/pickers.tsx", "utf8");
  assert.equal(ids.length, 20);
  for (const [mode, examples] of Object.entries(data)) {
    assert.deepEqual(Object.keys(examples).sort(), [
      ...ids,
      "p-field-8",
      "p-field-9",
      "p-group-23",
    ]);
    for (const id of ids) assert.ok(jsx.includes('["' + id + '",Combobox'));
    for (const i of [9, 12, 14, 19, 20]) {
      const g = examples["p-combobox-" + i],
        spec = g.spec;
      const chips = spec.multiple === "chips";
      assert.equal(spec.keepOpen, chips);
      assert.equal(spec.filteredOpen, false);
      assert.deepEqual(
        g.pieces.map((p) => p.children[chips ? 0 : 1].text),
        g.groups[0].rows.map((r) => r.choice),
      );
      assert.equal(spec.defaults.length, i === 12 ? 0 : 2);
      for (const p of g.pieces) assert.ok(p.children.at(-1).children[0].runs);
      if (chips) {
        assert.equal(
          g.normal.style.wrapHeight,
          mode.endsWith("compact") ? 164 : i === 14 ? 144 : 116,
        );
        let x =
            spec.padding +
            (g.filledAddon ? g.filledAddon.style.width + spec.gapX : 0),
          y = spec.padding;
        const widths = [...g.normal.style.optionWidths, spec.minEditor];
        for (const [j, n] of [...g.pieces, g.filled].entries()) {
          if (x + widths[j] > g.normal.style.width - spec.padding) {
            x = spec.padding;
            y += g.field.style.height + spec.gapY;
          }
          assert.deepEqual([n.x[1], n.y], [x, y]);
          x += widths[j] + spec.gapX;
        }
      } else {
        assert.equal(spec.divider, i === 19 ? 0 : 1);
        assert.equal(g.pieces.length, 6);
        assert.ok(
          g.pieces.every(
            (p) => p.children[0].children[0].slot === "avatar-fallback",
          ),
        );
      }
    }
    const form = examples["p-combobox-12"];
    assert.equal(form.spec.message, "Favorite items: {value}");
    assert.equal(form.busy.y, form.submit.y);
    assert.equal(form.spec.values.length, 10);
  }
});

test("single-select combobox captures selected checks, triggers, grouped rows and form states", () => {
  const data = JSON.parse(readFileSync("dist/combobox.json"));
  const jsx = readFileSync("src/components/generated/pickers.tsx", "utf8");
  assert.equal(Object.keys(data).length, 4);
  for (const mode of Object.values(data)) {
    for (const i of [1, 2, 3, 4, 5, 6, 7, 8, 11, 13, 15]) {
      const id = "p-combobox-" + i,
        g = mode[id];
      assert.ok(jsx.includes('["' + id + '",Combobox' + i + "]"));
      assert.ok(g.spec.combo && g.toggle);
      if (i === 2) {
        assert.equal(g.spec.initial, "Orange");
        assert.ok(g.spec.disabled);
        continue;
      }
      assert.equal(g.spec.auto, i === 6);
      assert.ok(g.spec.focusOpen && g.hot && g.indicator.children[0].runs);
      assert.equal(!!g.clear, i === 7);
      assert.deepEqual(
        g.groups.map((x) => x.rows.length),
        i === 8 ? [5, 4, 33] : [10],
      );
      for (const group of g.groups)
        assert.ok(group.rows.every((row) => row.choice));
    }
    const tz = mode["p-combobox-16"];
    assert.ok(tz.spec.auto && tz.spec.zones.length > 400);
    assert.equal(tz.groups[0].rows.length, 1);
    assert.deepEqual(
      tz.spec.zones.find(([, id]) => id === "Europe/London"),
      [tz.spec.initial, "Europe/London"],
    );
    for (const i of [10, 17, 18]) {
      const g = mode["p-combobox-" + i];
      assert.ok(
        g.header && g.focus && g.search && g.addon && g.chosen && g.indicator,
      );
      assert.equal(g.spec.auto, i === 17);
      assert.equal(g.spec.gap, 4);
      assert.equal(g.header.style.sides[2], 1);
    }
    assert.equal(mode["p-combobox-10"].spec.countries.length, 188);
    assert.deepEqual(mode["p-combobox-17"].spec.zones, tz.spec.zones);
    assert.equal(
      mode["p-combobox-17"].panel.style.optionWidths.length,
      tz.spec.zones.length,
    );
    const form = mode["p-combobox-11"];
    assert.equal(form.spec.message, "Favorite item: {value}");
    assert.ok(form.error && form.busy && form.invalid);
  }
});

test("autocomplete compiles all upstream examples across themes and breakpoints", () => {
  const data = JSON.parse(readFileSync("dist/autocomplete.json"));
  const ids = Object.keys(
    JSON.parse(readFileSync("dist/registry.json")).examples,
  )
    .filter((n) => /^p-autocomplete-\d+$/.test(n))
    .sort();
  const jsx = readFileSync("src/components/generated/pickers.tsx", "utf8");
  assert.equal(ids.length, 16);
  assert.equal(Object.keys(data).length, 4);
  for (const examples of Object.values(data)) {
    assert.deepEqual(Object.keys(examples).sort(), [...ids, "p-field-7"]);
    const at = (i) => examples["p-autocomplete-" + i];
    for (const id of ids) {
      assert.ok(jsx.includes('["' + id + '",Autocomplete'));
      const g = examples[id];
      assert.equal(g.spec.disabled, g === at(2));
      if (!g.spec.disabled) assert.ok(g.panel && g.hot && g.empty && g.focus);
    }
    assert.equal(at(6).spec.inline, true);
    assert.equal(at(7).spec.auto, true);
    assert.ok(at(8).clear && at(9).toggle && at(9).clear);
    assert.deepEqual(
      at(10).groups.map((g) => g.rows.length),
      [5, 4, 33],
    );
    assert.equal(at(11).spec.limit, 7);
    assert.equal(at(11).groups[0].rows.length, 24);
    assert.deepEqual(at(12).spec.wait, [300, 500, 100]);
    assert.ok(at(12).failure && at(12).loading);
    assert.equal(at(13).spec.message, "Favorite item: {value}");
    assert.equal(at(16).groups[0].rows.length, 8);
  }
});

test("select captures all upstream variants, option states, templates and form results", () => {
  const data = JSON.parse(readFileSync("dist/selects.json"));
  const ids = Object.keys(
    JSON.parse(readFileSync("dist/registry.json")).examples,
  )
    .filter((n) => /^p-select-\d+$/.test(n))
    .sort();
  const jsx = readFileSync("src/components/generated/pickers.tsx", "utf8");
  assert.equal(ids.length, 24);
  assert.equal(Object.keys(data).length, 4);
  for (const [mode, examples] of Object.entries(data)) {
    assert.deepEqual(Object.keys(examples).sort(), ["p-field-11", ...ids]);
    for (const [id, g] of Object.entries(examples)) {
      assert.ok(
        jsx.includes(
          '["' + id + (id === "p-field-11" ? '",Field11]' : '",Select'),
        ),
      );
      if (g.base.disabled) {
        assert.equal(id, "p-select-4");
        continue;
      }
      assert.ok(g.mark.children[0].runs.length > 0);
      assert.ok(g.rows.every((r) => r.label && r.style.height > 0));
      if (!g.summaries && !g.zones)
        g.rows.forEach((row, i) => assert.equal(!!g.values[i], !row.disabled));
    }
    const group = (n) => examples["p-select-" + n];
    assert.equal(
      group(1).base.style.height,
      mode.endsWith("compact") ? 36 : 32,
    );
    assert.equal(group(1).align, true);
    assert.equal(group(5).align, false);
    assert.equal(group(5).dy, 4);
    assert.deepEqual(group(7).initial, [4, 9]);
    assert.equal(group(7).summaries[42], "JavaScript (+1 more)");
    assert.deepEqual(group(11).messages, [
      "Framework: next",
      "Framework: vite",
      "Framework: astro",
    ]);
    assert.equal(group(11).delay, 0.8);
    assert.equal(group(12).rows.filter((r) => r.disabled).length, 2);
    assert.match(group(13).zones[group(13).initial[0]], /Europe\/London/);
    assert.ok(group(13).zones.length > 400);
    for (const arrow of [group(13).up, group(13).down]) {
      assert.equal(arrow.style.height, 24);
      assert.equal(arrow.children[0].x[0], 0.5);
      assert.ok(arrow.children[0].runs.length);
    }
  }
});

test("command compiles the grouped source data, hot state, editor, mask and responsive chrome", () => {
  const data = JSON.parse(readFileSync("dist/commands.json"));
  assert.equal(Object.keys(data).length, 4);
  for (const [mode, examples] of Object.entries(data)) {
    const { view, hot, field, empty } = examples["p-command-1"];
    const compact = mode.endsWith("compact");
    assert.deepEqual(
      view.bounds.slice(1),
      compact ? [32, 358, 420] : [80, 576, 420],
    );
    assert.equal(view.metrics.fade, 24);
    assert.equal(
      field.style.editor.placeholder,
      "Search for apps and commands...",
    );
    assert.equal(empty.text, "No results found.");
    const tree = (n) => [n, ...n.children.flatMap(tree)];
    const ai = examples["p-command-2"];
    assert.equal(ai.busy.delay, 1.5);
    assert.equal(tree(ai.busy).filter((n) => n.slot === "skeleton").length, 11);
    assert.equal(
      tree(ai.view).filter((n) => n.slot === "command-item").length,
      9,
    );
    assert.equal(ai.aiField.style.editor.placeholder, "Ask AI anything…");
    assert.equal(ai.reply[0].style.minContainer, 240);
    assert.equal(ai.reply.at(-1).bounds[2], 574);
    assert.ok(ai.reply[0].style.height > ai.reply.at(-1).style.height);
    const prose = (n) =>
      tree(n)
        .filter((p) => p.tag === "p")
        .map((p) => p.text.replace(/\s+/g, " "));
    const paragraphs = prose(ai.reply[0]);
    assert.equal(paragraphs.length, 3);
    for (const layout of ai.reply) {
      assert.deepEqual(prose(layout), paragraphs);
      assert.equal(tree(layout).filter((n) => n.tag === "a").length, 3);
    }
    const rows = tree(view).filter((n) => n.slot === "command-item");
    assert.equal(rows.length, 10);
    assert.equal(rows[0].children[1].text, "⌘L");
    assert.equal(rows[0].style.height, compact ? 36 : 32);
    assert.notDeepEqual(rows[0].style.bg, hot.style.bg);
    assert.ok(
      tree(view)
        .filter((n) => n.slot === "svg")
        .every((n) => n.runs.length),
    );
  }
});

test("responsive content retains upstream line breaks, icons, and viewport-specific actions", () => {
  const data = JSON.parse(readFileSync("dist/content.json"));
  const ids = Object.keys(
    JSON.parse(readFileSync("dist/registry.json")).examples,
  ).filter(
    (n) =>
      /^p-table-[123567]$/.test(n) ||
      /^p-(alert|empty|kbd|separator|frame|collapsible|scroll-area)-\d+$/.test(
        n,
      ),
  );
  const jsx = readFileSync("src/components/generated/selections.tsx", "utf8");
  assert.equal(ids.length, 26);
  assert.equal(Object.keys(data).length, 4);
  for (const [mode, groups] of Object.entries(data)) {
    assert.deepEqual(Object.keys(groups), ids);
    const compact = mode.endsWith("compact");
    for (const [id, layouts] of Object.entries(groups)) {
      assert.ok(jsx.includes('["' + id + '",'));
      for (const medium of [false, true]) {
        const subset = layouts.filter((x) => !!x.style.medium === medium);
        if (!subset.length) {
          assert.ok(medium);
          continue;
        }
        assert.equal(subset[0].style.minContainer, 180);
        for (let i = 1; i < subset.length; i++)
          assert.ok(
            subset[i].style.minContainer > subset[i - 1].style.minContainer,
          );
      }
    }
    for (const name of ["p-collapsible-1", "p-frame-2"]) {
      for (const view of groups[name]) {
        assert.equal(view.foldPanel.style.durations[0], 0.2);
        assert.equal(
          view.style.height - view.foldPanel.style.height,
          name === "p-frame-2" ? (compact ? 60 : 56) : 24,
        );
      }
    }
    const keys = groups["p-collapsible-1"][0].foldPanel.children[0].children;
    assert.ok(
      keys.length === 3 &&
        keys.every((n) => n.style.monospace && n.style.x === 8),
    );
    const action = groups["p-alert-3"],
      large = action.at(-1),
      icon = large.children[0];
    assert.deepEqual(
      [icon.runs[0][1], icon.runs.at(-1)[1]],
      [2, 17],
      "preserve SVG viewBox",
    );
    assert.ok(action[0].children[2].text.includes("\n"));
    assert.ok(!large.children[2].text.includes("\n"));
    assert.equal(large.children[3].y, compact ? 65 : 22);
    assert.equal(
      large.children[3].children[0].actionPaint.press.style.opacity,
      compact ? 0.72 : 1,
    );
    const empty = groups["p-empty-1"];
    if (!compact)
      assert.equal(
        empty.filter((n) => !n.style.medium).at(-1).style.height -
          empty.at(-1).style.height,
        64,
      );
    for (const [i, [w, h, height, fade]] of [
      [0, 1240, 256, 0],
      [2896, 0, 114, 0],
      [400, 512, 320, 0],
      [0, 1240, 256, 24],
      [2896, 0, 124, 0],
    ].entries()) {
      const views = groups["p-scroll-area-" + (i + 1)];
      for (const view of views) {
        const m = view.scroll;
        assert.deepEqual(
          [m.width, m.height, view.style.height, m.fade],
          [w, h, height, fade],
        );
        assert.deepEqual(
          [m.margin, m.thickness, m.show, m.duration, m.delay],
          [4, 6, 0.1, 0.15, 0.3],
        );
        assert.equal(view.children[0].slot, "scroll-area-content");
        const body = view.children[0].children[0];
        if (!w) assert.equal(body.children[1].children.length, 50);
        else if (!h) assert.equal(body.children.length, 20);
        else assert.equal(body.text.split("\n").length, 20);
      }
    }
    for (const num of [1, 2, 3, 5, 6, 7]) {
      const [view] = groups["p-table-" + num];
      const container = view.table ? view : view.children[0];
      const selectable = num === 3 || num === 6;
      assert.equal(container.table.count, 6);
      if (num === 6 || num === 7)
        assert.deepEqual(
          view.style.bg,
          mode.startsWith("dark") ? [31, 31, 31, 255] : [248, 248, 248, 255],
        );
      const header = container.children[0].children.find(
        (n) => n.slot === "table-header",
      );
      assert.equal(header.children[0].style.sides[2], Number(num === 1));
      assert.equal(
        container.table.minimum,
        selectable
          ? compact
            ? 467
            : 458
          : compact
            ? 439 + Number(num === 1)
            : 432,
      );
      const table = container.children[0];
      const body = table.children.find((n) => n.slot === "table-body");
      assert.equal(body.children.length, 6);
      for (const [j, row] of body.children.entries()) {
        assert.equal(row.tableRow, j + 1);
        assert.notDeepEqual(row.tableHover, row.style.bg);
        assert.equal(row.children.length, selectable ? 5 : 4);
        if (selectable) {
          assert.notDeepEqual(row.selected, row.tableHover);
          const box = row.children[0].children[0];
          assert.equal(box.tableCheck, j + 1);
          for (const state of box.states)
            assert.ok(state.children[0].children[0].runs.length > 0);
        }
      }
      assert.equal(
        table.children.at(-1).children[0].children.at(-1).text,
        "$39,550",
      );
    }
    const separator = groups["p-separator-1"].at(-1);
    assert.deepEqual(separator.w, [0, 288]);
  }
});

test("meter and progress layouts preserve the browser range, labels and transition", () => {
  const groups = JSON.parse(readFileSync("dist/gauges.json"));
  const ids = Object.keys(
    JSON.parse(readFileSync("dist/registry.json")).examples,
  ).filter((n) => /^p-(meter|progress)-/.test(n));
  assert.equal(ids.length, 7);
  assert.equal(Object.keys(groups).length, 4);
  const source = readFileSync(
    "src/components/generated/selections.tsx",
    "utf8",
  );
  for (const group of Object.values(groups)) {
    assert.deepEqual(Object.keys(group), ids);
    for (const [id, { view, samples }] of Object.entries(group)) {
      assert.ok(source.includes('["' + id + '",'));
      const track = view.children.find((n) => n.gauge);
      const { min, max, initial, period, increment } = track.gauge;
      const bar = track.children[0];
      assert.deepEqual(bar.w, [(initial - min) / (max - min), 0]);
      assert.equal(track.style.height, id.startsWith("p-meter-") ? 8 : 6);
      assert.ok(!view.children.some((n) => n.text === "x"));
      if (id === "p-progress-1") {
        assert.deepEqual([initial, period, increment], [20, 1, 25]);
        assert.equal(bar.style.durations[0], 0.5);
        assert.deepEqual(
          samples.map((v) => Math.round(v * 1000)),
          [200, 259, 394, 440, 450],
        );
      } else assert.equal(samples, undefined);
    }
    assert.equal(group["p-meter-4"].view.children[1].children[0].w[0], 0.4);
    assert.deepEqual(
      group["p-progress-3"].view.children[0].children.map((n) => n.text),
      ["Upload", "502 / 512"],
    );
  }
});

test("slider controls compile browser-measured ranges, collision rules and live labels", () => {
  const data = JSON.parse(readFileSync("dist/sliders.json"));
  const ids = Object.keys(
    JSON.parse(readFileSync("dist/registry.json")).examples,
  )
    .filter((id) => id.startsWith("p-slider-"))
    .sort();
  const source = readFileSync(
    "src/components/generated/selections.tsx",
    "utf8",
  );
  assert.equal(ids.length, 23);
  assert.equal(Object.keys(data).length, 4);
  function flat(n) {
    return [n, ...n.children.flatMap(flat)];
  }
  for (const groups of Object.values(data)) {
    assert.deepEqual(Object.keys(groups).sort(), ["p-field-16", ...ids]);
    for (const id of ids) {
      assert.ok(source.includes('["' + id + '",Slider'));
      const { view, specs } = groups[id];
      const nodes = flat(view);
      const tracks = nodes.filter((n) => n.trackIndex !== undefined);
      assert.equal(tracks.length, specs.length);
      assert.ok(!nodes.some((n) => n.tag === "input" && !n.number));
      for (const [i, s] of specs.entries()) {
        assert.equal(tracks[i].trackIndex, i);
        assert.equal(tracks[i].end.length, s.initial.length);
        if (s.disabled) assert.deepEqual(tracks[i].end, s.initial);
        else if (s.collision === "push")
          assert.ok(tracks[i].end.every((v) => v === s.max));
      }
      for (const { readout, text } of nodes.filter((n) => n.readout)) {
        const s = specs[0];
        assert.equal(
          readout
            .map((row, i) => row[(s.initial[i] - s.min) / s.step])
            .join(""),
          text,
        );
      }
    }
    const nodes = (i) => flat(groups["p-slider-" + i].view);
    assert.deepEqual(
      [7, 9, 10].map((i) => nodes(i).find((n) => n.end).end),
      [
        [100, 100],
        [75, 75],
        [75, 100],
      ],
    );
    assert.equal(
      nodes(15)
        .find((n) => n.readout)
        .readout[1].at(-1),
      "1,240+",
    );
    const bars = nodes(22).filter((n) => n.interval);
    assert.equal(bars.length, 40);
    assert.ok(bars.every((b) => b.hover.style.bg[3] > b.style.bg[3]));
    const { counts, initial, min, max } = groups["p-slider-22"].specs[0];
    assert.equal(counts.length, max - min + 2);
    assert.equal(counts[initial[1] - min + 1] - counts[initial[0] - min], 93);
    assert.deepEqual(nodes(23).find((n) => n.volume).volume, [
      "Volume: ",
      ", ",
    ]);
  }
});

test("checkbox groups preserve partial selections and nested parent memory", () => {
  const data = JSON.parse(readFileSync("dist/check-groups.json"));
  const ids = Object.keys(
    JSON.parse(readFileSync("dist/registry.json")).examples,
  ).filter((id) => id.startsWith("p-checkbox-group-"));
  assert.equal(Object.keys(data).length, 4);
  for (const groups of Object.values(data)) {
    assert.deepEqual(Object.keys(groups), [...ids, "p-field-13"]);
    assert.deepEqual(
      Object.values(groups).map((g) => g.views.length),
      [8, 4, 8, 64, 8, 8],
    );
    for (const g of Object.values(groups)) {
      assert.equal(new Set(g.marks.map((m) => m.join())).size, g.views.length);
      for (const [i, s] of g.states.entries()) {
        assert.ok(g.views[s.view]);
        assert.equal(s.next.length, g.info.length);
        for (const [j, index] of s.next.entries()) {
          assert.ok(g.states[index]);
          if (g.info[j].disabled) assert.equal(index, i);
        }
      }
    }
    const nested = groups["p-checkbox-group-4"];
    const flatten = (n) => [n, ...n.children.flatMap(flatten)];
    for (const view of nested.views)
      for (const box of flatten(view).filter((n) => n.slot === "checkbox")) {
        assert.ok(box.style.keyRing);
        assert.equal(box.style.ring, undefined);
      }
    let state = 0;
    const trace = [4, 3, 3, 3, 1, 0, 0, 0, 2, 5, 0, 0, 0, 3, 3, 3].map((i) => {
      state = nested.states[state].next[i];
      return nested.marks[nested.states[state].view].map((m) => m[0]).join("");
    });
    assert.deepEqual(trace, [
      "mffmtfff",
      "mffttttt",
      "ffffffff",
      "mffmtfff",
      "mtfmtfff",
      "tttttttt",
      "ffffffff",
      "mtffffff",
      "mttfffff",
      "mttmftff",
      "tttttttt",
      "ffffffff",
      "mttfffff",
      "tttttttt",
      "mttfffff",
      "mttmftff",
    ]);
    const messages = groups["p-checkbox-group-5"].views.map(
      (v) => v.children.find((n) => n.submit).submit.result,
    );
    assert.equal(new Set(messages).size, 8);
    assert.ok(messages.includes("Selected: none"));
    assert.ok(messages.includes("Selected: next, vite, astro"));
  }
});

test("radio selection follows the browser across labels, disabled items and segment variants", () => {
  const modes = JSON.parse(readFileSync("dist/radios.json"));
  assert.equal(Object.keys(modes).length, 4);
  const flatten = (n) => [n, ...n.children.flatMap(flatten)];
  for (const [mode, groups] of Object.entries(modes)) {
    assert.equal(Object.keys(groups).length, 11);
    const submissions = groups["p-radio-group-5"].views.map(
      (v) => flatten(v).find((n) => n.submit).submit,
    );
    assert.deepEqual(
      submissions.map((x) => x.result),
      ["Selected: next", "Selected: vite", "Selected: astro"],
    );
    for (const s of submissions) {
      assert.equal(s.delay, 0.8);
      assert.equal(s.period, 1);
      assert.ok(s.busy.disabled);
      assert.ok(s.busy.children.find((n) => n.tag === "svg").runs.length > 0);
    }
    for (const [index, view] of groups["p-radio-group-6"].views.entries()) {
      const boxes = flatten(view).filter((n) => n.style.layers);
      assert.deepEqual(
        boxes.map((n) => n.style.layers.length),
        [12, 6, 6],
      );
      assert.equal(boxes.filter((n) => n.style.ring).length, 1);
      assert.equal(boxes[index].style.ringOffset, 1);
      assert.deepEqual(
        boxes.map((n) => n.style.opacity),
        [0, 1, 2].map((i) => (i === index ? 1 : 0.8)),
      );
      assert.equal(flatten(view).filter((n) => n.hiddenRadio).length, 3);
    }
    assert.deepEqual(
      groups["p-radio-group-3"].info.map((c) => c.label),
      [0, 1],
    );
    assert.equal(groups["p-radio-group-10"].tips.length, 12);
    assert.equal(groups["p-radio-group-2"].navigation[0][0], 2);
    for (const [id, { info, views, states, navigation }] of Object.entries(
      groups,
    )) {
      assert.equal(states.length, info.filter((c) => !c.disabled).length);
      assert.equal(views.length, states.length);
      for (const [j, state] of states.entries()) {
        const nodes = flatten(views[j]);
        assert.equal(nodes.filter((n) => n.choice).length, info.length);
        assert.equal(nodes.filter((n) => n.tag === "input").length, 0);
        const marks = nodes.filter(
          (n) => n.slot === "Dot" && n.style.opacity > 0,
        );
        if (nodes.some((n) => n.slot === "radio")) {
          assert.equal(marks.length, 1, id);
          assert.equal(marks[0].bounds[2], mode.endsWith("wide") ? 6 : 8);
        }
        for (const [i, c] of info.entries()) {
          assert.equal(
            states[state.next[i]].index,
            c.disabled ? state.index : i,
          );
          if (!c.disabled) {
            const [right, left, , , down, up] = navigation[i];
            assert.equal(right, down);
            assert.equal(left, up);
            assert.equal(info[right].disabled, false);
            assert.equal(info[left].disabled, false);
          }
        }
      }
    }
  }
});

test("shared tooltip bindings are emitted only for uniform grouped surfaces", () => {
  const source = readFileSync(
    "src/components/generated/selections.tsx",
    "utf8",
  );
  const names = Array.from(
    source.matchAll(
      /export function (\w+)\([^\n]*?return <Selection sharedHint\b/g,
    ),
    (match) => match[1],
  ).sort();
  assert.deepEqual(names, [
    "RadioGroup10",
    "ToggleGroup9",
    "Tooltip2",
    "Tooltip3",
  ]);
  for (const file of ["radios", "toggle-groups"]) {
    for (const mode of Object.values(
      JSON.parse(readFileSync("dist/" + file + ".json")),
    )) {
      for (const { tips } of Object.values(mode)) {
        if (!tips.length) continue;
        const paint = ({ width, height, right, bottom, durations, ...style }) =>
          style;
        for (const tip of tips) {
          assert.ok(tip.hint.timeout > 0);
          assert.deepEqual(tip.hint, tips[0].hint);
          assert.deepEqual(paint(tip.style), paint(tips[0].style));
        }
      }
    }
  }
});

test("toggle groups preserve keyboard destinations, masks and every pressed combination", () => {
  const groups = JSON.parse(readFileSync("dist/toggle-groups.json"));
  const inventory = JSON.parse(readFileSync("dist/registry.json"));
  const ids = Object.keys(inventory.examples).filter(
    (id) => /^p-toggle-group-\d+$/.test(id) || /^p-tooltip-[23]$/.test(id),
  );
  assert.equal(Object.keys(groups).length, 4);
  for (const mode of Object.values(groups)) {
    assert.deepEqual(Object.keys(mode), ids);
    assert.deepEqual(
      Object.values(mode).map((g) => g.states.length),
      [4, 4, 4, 4, 4, 1, 3, 8, 8, 8, 8],
    );
    for (const [
      id,
      { states, views, tips, navigation, vertical },
    ] of Object.entries(mode)) {
      assert.equal(states.length, views.length);
      assert.equal(vertical, id === "p-toggle-group-5");
      assert.equal(
        tips.length,
        id === "p-toggle-group-9" || id.startsWith("p-tooltip-") ? 3 : 0,
      );
      const controls = views[0].children.filter((c) => c.choice);
      assert.equal(controls.length, 3);
      for (const [index, button] of controls.entries()) {
        assert.ok(button.children[0].runs.length);
        if (button.disabled) assert.deepEqual(navigation[index], []);
        else {
          assert.ok(button.style.keyRing.width > 0);
          assert.equal(navigation[index].length, 4);
          for (const dest of navigation[index])
            assert.equal(controls[dest].disabled, false);
        }
      }
      for (const [stateIndex, state] of states.entries()) {
        assert.equal(
          state.path.reduce((s, a) => states[s].next[a], 0),
          stateIndex,
        );
        for (const [index, target] of state.next.entries()) {
          const expected = state.pressed.map((value, i) =>
            controls[index].disabled
              ? value
              : index === i
                ? !value
                : states.length === 8 && value,
          );
          assert.deepEqual(states[target].pressed, expected);
        }
        for (const child of views[stateIndex].children) {
          if (child.choice) assert.ok(child.hover);
          else assert.equal(child.style.overlays.length, 3);
        }
      }
    }
  }
});

test("binary controls retain independent states and measured breakpoints", () => {
  const groups = JSON.parse(readFileSync("dist/binary.json"));
  assert.equal(Object.keys(groups).length, 4);
  for (const mode of Object.values(groups)) {
    assert.equal(Object.keys(mode).length, 20);
    for (const [id, messages] of Object.entries({
      "p-checkbox-5": ["Terms: yes", "Terms: null"],
      "p-switch-5": ["Marketing emails: on", "Marketing emails: null"],
    })) {
      assert.equal(mode[id].info[0].checked, true);
      for (const [i, state] of mode[id].states.entries()) {
        for (const layout of state.layouts) {
          const button = layout.children.at(-1);
          assert.equal(button.submit.result, messages[i]);
          assert.equal(button.submit.delay, 0.8);
          assert.ok(button.submit.busy.disabled);
          assert.ok(button.submit.busy.children.some((n) => n.runs?.length));
          assert.deepEqual(button.submit.busy.w, button.w);
        }
      }
    }
    for (const [id, { states, widths, info }] of Object.entries(mode)) {
      assert.equal(states.length, info[0].disabled ? 1 : 2);
      assert.equal(info.length, id === "p-toggle-7" ? 3 : 1);
      for (const [i, state] of states.entries()) {
        assert.equal(state.layouts.length, widths.length);
        assert.equal(state.hover.length, info.length);
        assert.equal(state.press.length, info.length);
        for (const [index, layout] of state.layouts.entries()) {
          assert.equal(layout.style.minContainer, widths[index]);
          const controls = [];
          function visit(n) {
            if (["switch", "toggle", "checkbox"].includes(n.slot))
              controls.push(n);
            assert.notEqual(n.tag, "input");
            if (n.tag === "svg") assert.ok(n.runs.length);
            if (n.slot === "switch-thumb")
              assert.ok(n.style.press.width >= n.style.width);
            if (n.tag === "p")
              assert.equal(
                n.style.height,
                n.text.split("\n").length * n.style.line,
              );
            n.children.forEach(visit);
          }
          visit(layout);
          assert.equal(controls.length, info.length);
          for (const [j, n] of controls.entries()) {
            if (n.slot === "checkbox")
              assert.equal(
                n.children.length === 1,
                info[j].checked !== (i === 1),
              );
          }
        }
      }
    }
  }
});

test("accordion replay captures every reachable state and action in all four modes", () => {
  const groups = JSON.parse(readFileSync("dist/disclosures.json"));
  const inventory = JSON.parse(readFileSync("dist/registry.json"));
  const examples = Object.keys(inventory.examples).filter((n) =>
    /^p-accordion-\d+$/.test(n),
  );
  assert.equal(Object.keys(groups).length, 4);
  for (const mode of Object.values(groups)) {
    assert.deepEqual(Object.keys(mode), examples);
    assert.deepEqual(
      Object.values(mode).map((group) => group.views.length),
      [4, 4, 8, 5],
    );
    for (const { states, views, focus } of Object.values(mode)) {
      assert.equal(focus.style.ring.width, 3);
      assert.equal(states.length, views.length);
      for (const [index, s] of states.entries()) {
        const view = views[index];
        const items = (view.slot === "accordion" ? view : view.children[0])
          .children;
        for (const [j, item] of items.entries()) {
          const body = item.children[1]?.children[0];
          assert.equal(Boolean(body), s.open[j]);
          if (!body) continue;
          const { wraps } = body.style;
          assert.ok(wraps.length > 1);
          assert.equal(
            wraps.findLast(([min]) => min <= body.bounds[2])[1],
            body.bounds[3],
          );
          for (const [min, height, text] of wraps) {
            assert.ok(min > 0);
            assert.equal(
              text.replaceAll("-\n", "-").replaceAll("\n", " "),
              body.text,
            );
            assert.equal(
              height,
              text.split("\n").length * body.style.line + body.style.pb,
            );
          }
        }
        assert.equal(s.next.length, s.count);
        assert.equal(
          s.path.reduce((state, action) => states[state].next[action], 0),
          index,
        );
        for (const [action, target] of s.next.entries()) {
          const dest = states[target];
          assert.ok(dest);
          if (action === s.open.length)
            assert.deepEqual(dest.open, [true, true, false]);
          else if (states.length === 8)
            assert.deepEqual(
              dest.open,
              s.open.map((open, i) => (i === action ? !open : open)),
            );
          // A single-select root compares the first value, even when
          // the controlled action has forced two panels open.
          else
            assert.deepEqual(
              dest.open,
              s.open.map(
                (_, i) => i === action && s.open.indexOf(true) !== action,
              ),
            );
        }
      }
    }
  }
});

test("Navigation and pagination use the upstream preview props, breakpoints and transitions", () => {
  const groups = JSON.parse(readFileSync("dist/routes.json"));
  const flat = (n) => [n, ...n.children.flatMap(flat)];
  assert.equal(Object.keys(groups).length, 4);
  for (const [mode, examples] of Object.entries(groups)) {
    assert.equal(Object.keys(examples).length, 6);
    for (const [id, g] of Object.entries(examples)) {
      assert.deepEqual(g.props, {
        currentPage: 1,
        totalPages: 10,
        totalResults: 100,
      });
      assert.equal(g.initial, 0);
      assert.equal(g.steps.length, g.views.length);
      for (const [i, v] of g.views.entries()) {
        assert.deepEqual(v.x, [0, 0]);
        const targets = flat(v).filter((n) => n.route !== undefined);
        assert.equal(targets.length, g.steps[i].length);
        assert.ok(targets.every((t, j) => t.route === j && t.hover));
        if (id.startsWith("p-navigation-")) {
          assert.equal(g.views.length, 3);
          assert.deepEqual(
            g.steps[i].map((s) => s.href),
            ["#overview", "#activity", "#settings"],
          );
          assert.deepEqual(
            g.steps[i].map((s) => s.to),
            [0, 1, 2],
          );
          const indicator = v.children.at(-1);
          assert.equal(indicator.slot, "segmented-control-indicator");
          assert.ok(Math.abs(indicator.x[1] - targets[i].x[1]) < 1);
          assert.ok(indicator.style.durations[0] > 0);
        } else if (id === "p-pagination-1") {
          assert.deepEqual(
            g.steps[i].map((s) => s.href),
            ["#", "#", "#", "#", "#"],
          );
          assert.equal(g.views.length, 1);
          assert.equal(targets[2].text, "2");
        } else {
          assert.equal(g.views.length, 10);
          assert.equal(targets[0].disabled, i === 0);
          assert.equal(targets[1].disabled, i === 9);
          assert.deepEqual(
            g.steps[i].map((s) => s.to),
            [Math.max(0, i - 1), Math.min(9, i + 1)],
          );
          if (g.select) {
            assert.equal(
              g.select.rows[i].label,
              i * 10 + 1 + "-" + (i + 1) * 10,
            );
            const trigger = flat(v).find((n) => n.controlled);
            assert.equal(trigger.w[1], g.select.values[i].w[1]);
            assert.equal(
              targets[0].children[0].tag,
              mode.endsWith("compact") ? "svg" : "span",
            );
          }
        }
      }
    }
  }
});

test("Group and menu trees preserve joined edges, input focus and popup state", () => {
  const result = JSON.parse(readFileSync("dist/joined.json"));
  const source = readFileSync("src/components/generated/joined.tsx", "utf8");
  const ids = {
    input: [10],
    dialog: [2],
    drawer: [13],
    "input-group": [17, 18],
    popover: [3, 4],
    group: [1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 22],
    breadcrumb: [1, 2, 3, 4, 5, 6, 7],
    menu: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    "context-menu": [1, 2, 3, 4, 5, 6, 7, 8],
  };
  const expected = Object.entries(ids)
    .flatMap(([group, ns]) => ns.map((n) => "p-" + group + "-" + n))
    .sort();
  const flat = (n) => [n, ...n.children.flatMap(flat)];
  assert.equal(Object.keys(result).length, 4);
  for (const mode of Object.values(result)) {
    assert.deepEqual(Object.keys(mode).sort(), expected);
    for (const [
      id,
      { views, cap, menu, pickers = [], initial },
    ] of Object.entries(mode)) {
      if (id === "p-dialog-2") {
        assert.ok(mode[id].dialog);
        assert.ok(source.includes("export function Dialog2("));
        assert.deepEqual(menu.spec.labels, ["Open dialog"]);
      } else if (id === "p-drawer-13") {
        assert.ok(mode[id].drawer);
        assert.ok(source.includes("export function Drawer13("));
      } else assert.ok(source.includes(JSON.stringify(id)));
      assert.ok(cap > 0);
      const nodes = flat(views[0]);
      const buttons = nodes.filter((n) => n.joinButton !== undefined);
      assert.equal(
        views.length,
        (nodes.filter((n) => n.style.editor).length + 1) *
          pickers.reduce((n, items) => n * items.length, 1),
      );
      for (const line of nodes.filter((n) => n.joinLine)) {
        assert.equal(line.style.overlays.length, buttons.length);
      }
      if (pickers.length) {
        assert.deepEqual(initial, id === "p-group-15" ? [2, 0] : [0]);
        for (const [k, variants] of pickers.entries()) {
          for (const [j, variant] of variants.entries()) {
            assert.deepEqual(variant.initial, [j]);
            assert.equal(variant.rows.length, variants.length);
            assert.ok(variant.mark.children[0].runs.length);
            assert.equal(variant.pickerIndex, k);
            assert.ok(!variant.base.style.ring);
          }
        }
        for (const [i, v] of views.entries()) {
          assert.ok(v.minWidth > 0 && v.capWidth > v.minWidth);
          assert.equal(
            flat(v).filter((n) => n.pickerIndex !== undefined).length,
            pickers.length,
          );
          if (!(i % 2)) assert.ok(!flat(v).some((n) => n.style.ring));
        }
      }
      for (let i = 1; i < views.length; i += pickers.length ? 2 : 1) {
        const resting = pickers.length ? flat(views[i - 1]) : nodes;
        const focused = flat(views[i]);
        assert.ok(focused.some((n) => n.style.ring));
        if (mode[id].fluid) {
          assert.equal(views[i].w[0], 1);
          assert.equal(views[i].slot, "input-group");
          assert.equal(focused.filter((n) => n.style.editor).length, 1);
          continue;
        }
        const dx =
          focused.find((n) => n.joinLine).x[1] -
          resting.find((n) => n.joinLine).x[1];
        assert.equal(Math.abs(dx), 1);
      }
      if (id.startsWith("p-breadcrumb-")) {
        const states = views[0].trail;
        assert.equal(states[0].width, cap);
        assert.ok(states.at(-1).height > states[0].height);
        for (const [i, s] of states.entries()) {
          assert.equal(
            s.points.length,
            nodes.filter((n) => n.crumb !== undefined).length,
          );
          if (i) assert.ok(s.width < states[i - 1].width);
        }
        assert.deepEqual(
          nodes.filter((n) => n.href).map((n) => n.href),
          id === "p-breadcrumb-7" ? ["/"] : ["/", "/docs"],
        );
        assert.ok(!nodes.some((n) => n.text === "More"));
        if (id === "p-breadcrumb-7") {
          const select = nodes.find((n) => n.embedded).embedded;
          assert.deepEqual(
            select.rows.map((n) => n.label),
            ["Orion", "Sigma", "Dorado"],
          );
          assert.deepEqual(select.initial, [0]);
        }
      }
      if (
        [
          "p-menu-5",
          "p-context-menu-2",
          "p-breadcrumb-1",
          "p-breadcrumb-4",
        ].includes(id)
      )
        assert.deepEqual(menu.spec.hrefs, ["/docs", "/particles"]);
      if (id === "p-input-group-17") {
        assert.equal(menu.spec.align, "start");
        assert.equal(menu.spec.gap, 4);
        assert.equal(menu.spec.offset, 0);
        assert.deepEqual(
          buttons.map((n) => n.tip.text),
          ["Add files and more", "Send"],
        );
        for (const v of views) {
          assert.ok(v.flow.stretch);
          assert.ok(
            flat(v).find((n) => n.slot === "input-group-addon").flow.move,
          );
        }
      }
      if (id === "p-input-group-18") {
        assert.equal(menu.spec.align, "end");
        assert.equal(menu.spec.offset, 4);
        assert.equal(menu.spec.gap, 8);
        assert.deepEqual(menu.spec.disabled, [true, false]);
        assert.equal(
          nodes.find((n) => n.style.editor).style.editor.value,
          "hello@coss.com",
        );
      }
      const popover = mode[id].popover;
      assert.equal(
        !!popover,
        buttons.some((n) => n.slot === "popover-trigger"),
      );
      if (popover) {
        if (id === "p-input-10") {
          assert.equal(popover.align, "start");
          assert.equal(popover.offset, -5);
          assert.equal(popover.gap, 6);
          assert.equal(popover.margin, 5);
          assert.notDeepEqual(
            buttons[1].pressedIcon.runs,
            buttons[1].children[0].runs,
          );
          assert.ok(
            nodes.find((n) => n.text === "https://" && n.editorIndex === 0),
          );
          continue;
        }
        const booking = id === "p-popover-4";
        assert.equal(popover.gap, 4);
        assert.equal(popover.margin, 5);
        assert.equal(popover.initial, booking ? 7 : 0);
        if (id === "p-popover-3") {
          assert.ok(popover.shared);
          assert.equal(buttons.length, 2);
          assert.equal(popover.views.length, 2);
          assert.equal(Math.round(popover.views[0].bounds[2]), 307);
          const profile = flat(popover.views[1]);
          const avatar = profile.find((n) => n.photo);
          assert.equal(avatar.text, "MA");
          assert.equal(avatar.photo.size, 32);
          assert.equal(
            Buffer.from(avatar.photo.pixels, "base64").length,
            32 * 32 * 4,
          );
          assert.ok(profile.find((n) => n.popupPassive).hover);
          continue;
        }
        assert.equal(popover.views.length, booking ? 8 : 1);
        for (const [mask, p] of popover.views.entries()) {
          assert.equal(p.bounds[2], booking ? 336 : 256);
          const all = flat(p);
          if (!booking) {
            assert.match(
              all.find((n) => n.slot === "popover-description").text,
              /\n/,
            );
            continue;
          }
          const choices = all.filter((n) => n.popupChoice !== undefined);
          assert.deepEqual(
            choices.map((n) => n.popupChoice),
            [mask ^ 1, mask ^ 2, mask ^ 4],
          );
          const buttons = all.filter((n) => n.popupClose);
          assert.deepEqual(
            buttons.map((n) => n.disabled),
            [!mask, !mask],
          );
          const checked = all.filter((n) => n.slot === "Check").length;
          assert.equal(buttons[1].children.at(-1).text, String(checked));
          assert.equal(checked, mask.toString(2).replaceAll("0", "").length);
        }
      }
      const trigger = buttons.find((n) => n.slot.endsWith("menu-trigger"));
      assert.equal(!!menu, !!trigger);
      if (!menu) continue;
      const rows = flat(menu.panel).filter((n) => n.joinItem !== undefined);
      assert.equal(rows.length, menu.spec.labels.length);
      assert.ok(
        rows.every(
          (n, i) => n.joinItem === i && n.hover.style.bg[3] > n.style.bg[3],
        ),
      );
      assert.equal(
        menu.submenus.length,
        ["p-menu-1", "p-drawer-13"].includes(id)
          ? 2
          : ["p-menu-7", "p-context-menu-3"].includes(id)
            ? 1
            : 0,
      );
      let owner = menu.panel;
      for (const child of menu.submenus) {
        const trigger = flat(owner).find((n) =>
          n.slot.endsWith("-sub-trigger"),
        );
        assert.equal(owner.branch.index, trigger.joinItem);
        assert.equal(owner.branch.height, trigger.bounds[3]);
        assert.equal(owner.branch.delay, 0.1);
        assert.equal(child.spec.gap, 0);
        assert.equal(child.spec.inset, -5);
        assert.ok(child.spec.labels.length >= 2);
        owner = child.panel;
      }
      if (id === "p-drawer-13") {
        assert.deepEqual(
          rows.filter((n) => n.disabled).map((n) => n.joinItem),
          [5],
        );
        assert.equal(menu.spec.initial[6], true);
        continue;
      }
      if (id === "p-menu-1") {
        assert.deepEqual(
          menu.spec.disabled.flatMap((v, i) => (v ? [i] : [])),
          [1, 6],
        );
        assert.deepEqual(
          menu.spec.radios.flatMap((v, i) => (v ? [i] : [])),
          [7, 8, 9],
        );
        assert.deepEqual(
          rows.flatMap((n) => (n.alternate ? [n.joinItem] : [])),
          [4, 5, 7, 8, 9, 10],
        );
        assert.ok(menu.spec.initial.every((v) => !v));
        const pause = rows[1];
        assert.equal(
          pause.children.find((n) => n.tag === "#text").style.opacity,
          pause.style.opacity,
        );
        assert.equal(menu.submenus[1].spec.labels[8], "Electronic");
        continue;
      }
      const selectable = [
        "p-menu-3",
        "p-menu-4",
        "p-menu-9",
        "p-context-menu-4",
        "p-context-menu-7",
        "p-context-menu-8",
      ].includes(id);
      assert.equal(!!menu.spec.initial, selectable);
      if (menu.spec.initial) {
        const radio = ["p-menu-4", "p-context-menu-7"].includes(id);
        const switches = ["p-menu-9", "p-context-menu-8"].includes(id);
        assert.equal(menu.spec.radio, radio);
        assert.deepEqual(
          menu.spec.initial,
          radio
            ? [false, false, true]
            : id === "p-menu-9"
              ? [true, false, true]
              : [true, false],
        );
        for (const [i, n] of rows.entries()) {
          const [on, off] = menu.spec.initial[i]
            ? [n, n.alternate]
            : [n.alternate, n];
          assert.equal(n.alternate.joinItem, i);
          for (const state of [on, off]) {
            const label = state.children.find((child) => child.text);
            assert.equal(label.text, menu.spec.labels[i]);
            assert.equal(label.style.inlineText, true);
          }
          assert.ok(n.alternate.hover.style.bg[3] > n.alternate.style.bg[3]);
          if (switches) {
            const track = on.children.at(-1),
              idle = off.children.at(-1);
            assert.ok(track.children[0].x[1] > idle.children[0].x[1]);
            assert.notDeepEqual(track.style.bg, idle.style.bg);
          } else {
            assert.ok(flat(on).some((n) => n.runs?.length));
            assert.ok(!flat(off).some((n) => n.runs?.length));
          }
        }
      }
      assert.equal(menu.spec.gap, id === "p-input-group-18" ? 8 : 4);
      assert.equal(menu.spec.context, id.startsWith("p-context-menu-"));
      if (id.startsWith("p-group-")) assert.equal(menu.spec.align, "end");
    }
    assert.equal(mode["p-group-5"].views[0].children[2].disabled, true);
    assert.equal(mode["p-menu-2"].menu.spec.hover, 0.1);
    assert.equal(mode["p-group-22"].numbers.length, 2);
    assert.ok(
      flat(mode["p-context-menu-6"].menu.panel).find((n) =>
        n.text.includes("⌫"),
      ).runs.length > 0,
    );
  }
});

test("Number Field measures all slots, steps, paints and form actions", () => {
  const read = (name) => JSON.parse(readFileSync("dist/" + name + ".json"));
  const ids = Object.keys(read("registry").examples).filter((k) =>
    k.startsWith("p-number-field-"),
  );
  const result = read("numbers");
  const source = readFileSync("src/components/generated/fields.tsx", "utf8");
  assert.equal(ids.length, 11);
  assert.equal(Object.keys(result).length, 4);
  const flat = (n) => [n, ...n.children.flatMap(flat)];
  for (const [mode, items] of Object.entries(result)) {
    assert.deepEqual(Object.keys(items), [
      "p-field-17",
      "p-input-group-6",
      ...ids,
    ]);
    const euro = items["p-input-group-6"];
    assert.equal(euro.view.quantityGroup, 0);
    assert.ok(euro.view.focused.style.ring);
    assert.equal(euro.specs[0].initial, 10);
    const parts = flat(euro.view);
    assert.equal(parts.filter((n) => n.quantityLabel === 0).length, 2);
    assert.equal(
      parts.find((n) => n.quantityInput === 0).style.textAlign,
      "left",
    );
    assert.deepEqual(
      parts.filter((n) => n.text).map((n) => n.text),
      ["€", "EUR"],
    );
    for (const id of ids) {
      assert.ok(source.includes(JSON.stringify(id)));
      const { specs, view, timing } = items[id];
      assert.deepEqual(timing, { delay: 0.4, interval: 0.06, sensitivity: 2 });
      const nodes = flat(view);
      assert.equal(specs.length, id === "p-number-field-9" ? 2 : 1);
      assert.equal(nodes.filter((n) => n.tag === "input").length, specs.length);
      for (const [index, spec] of specs.entries()) {
        const group = nodes.find((n) => n.quantityGroup === index);
        assert.equal(
          group.style.height,
          (mode.endsWith("compact") ? 36 : 32) +
            (id === "p-number-field-2"
              ? -4
              : id === "p-number-field-3"
                ? 4
                : 0),
        );
        const controls = group.children.filter((n) => n.quantityStep === index);
        assert.deepEqual(
          controls.map((n) => n.delta),
          [-1, 1],
        );
        assert.ok(controls.every((n) => n.children[0].runs.length));
        assert.equal(spec.disabled, id === "p-number-field-4");
        if (!spec.disabled) {
          assert.equal(spec.small, 0.1);
          assert.equal(spec.large, 10);
          assert.ok(group.focused.style.ring);
          assert.ok(controls.every((n) => n.hover));
        }
      }
    }
    assert.deepEqual(
      items["p-number-field-9"].specs.map((s) => s.step),
      [10, 0.1],
    );
    assert.equal(items["p-number-field-8"].specs[0].sample, "$1.57");
    const form = items["p-number-field-10"];
    assert.equal(form.cap, 256);
    const action = flat(form.view).find((n) => n.submit);
    assert.equal(action.submit.result, "Quantity: 1");
    assert.equal(action.submit.delay, 0.8);
  }
});

test("OTP layouts, filtering and validation come from all pinned upstream examples", () => {
  const read = (name) => JSON.parse(readFileSync("dist/" + name + ".json"));
  const ids = Object.keys(read("registry").examples).filter((n) =>
    n.startsWith("p-otp-field-"),
  );
  const result = read("otp");
  assert.equal(ids.length, 9);
  assert.equal(Object.keys(result).length, 4);
  const source = readFileSync("src/components/generated/fields.tsx", "utf8");
  for (const mode of Object.values(result)) {
    assert.deepEqual(Object.keys(mode), ids);
    for (const id of ids) {
      assert.ok(source.includes(JSON.stringify(id)));
      const { spec, states, focus, invalid } = mode[id];
      assert.equal(
        spec.length,
        ["p-otp-field-2", "p-otp-field-4"].includes(id) ? 4 : 6,
      );
      assert.equal(spec.mask, id === "p-otp-field-10");
      assert.ok(focus.ring);
      assert.deepEqual(focus.caret.color, focus.text);
      assert.ok(
        focus.caret.height >= focus.size && focus.caret.height <= focus.line,
      );
      if (spec.expected || spec.pulse)
        assert.notDeepEqual(invalid.ring, focus.ring);
      for (const layouts of states) {
        assert.equal(layouts[0].style.minContainer, 180);
        for (const view of layouts) {
          const row = view.children.find((n) => n.slot === "otp-field");
          const cells = row.children.filter(
            (n) => n.slot === "otp-field-input",
          );
          assert.deepEqual(
            cells.map((n) => n.otp),
            Array.from({ length: spec.length }, (_, i) => i),
          );
          assert.ok(cells.every((n) => n.style.editor.value === ""));
          assert.equal(
            row.children.some((n) => n.slot === "separator"),
            id === "p-otp-field-3",
          );
        }
      }
    }
    assert.equal(mode["p-otp-field-6"].spec.pulse, 0.4);
    assert.equal(mode["p-otp-field-7"].spec.expected, "123456");
    assert.equal(
      mode["p-otp-field-7"].states[1][0].children.at(-1).slot,
      "field-error",
    );
    assert.equal(
      mode["p-otp-field-7"].states[2][0].children.at(-1).text,
      "Code verified.",
    );
    assert.equal(mode["p-otp-field-8"].spec.reject, "[^a-zA-Z0-9]");
    assert.ok(mode["p-otp-field-8"].states[0].length > 1);
  }
});

test("project cards measure responsive form layouts and all framework choices", () => {
  const samples = JSON.parse(readFileSync("dist/cards.json"));
  const flat = (n) => [n, ...n.children.flatMap(flat)];
  for (const mode of ["darkwide", "lightwide", "darkcompact", "lightcompact"]) {
    const groups = samples[mode];
    assert.equal(Object.keys(groups).length, 11);
    const [frame] = groups["p-card-6"].layouts.findLast(
      ([view]) => view.style.minContainer <= 256,
    );
    assert.equal(
      frame.children[0].children[1].text,
      "Deploy your new project in\none-click.",
    );
    assert.deepEqual(
      frame.style.bg,
      mode.startsWith("dark") ? [31, 31, 31, 255] : [248, 248, 248, 255],
    );
    for (const [id, { layouts, select }] of Object.entries(groups)) {
      const login = id === "p-card-2" || id === "p-card-3";
      assert.equal(Boolean(select), !login && id !== "p-card-11");
      assert.equal(layouts[0][0].style.minContainer, 180);
      if (select) {
        assert.deepEqual(select.initial, [0]);
        assert.deepEqual(
          select.rows.map((n) => n.label),
          ["Next.js", "Vite", "Remix", "Astro"],
        );
        assert.deepEqual(select.base.w, [1, 0]);
        assert.equal(select.label.text, "Framework");
        assert.equal(select.base.y, mode.endsWith("compact") ? 26 : 24);
        assert.deepEqual(select.panel.w, [1, 30]);
        assert.equal(layouts.at(-1)[0].style.minContainer, 320);
      }
      let previous = 0;
      for (const [view, focus, password, ...invalid] of layouts) {
        assert.ok(view.style.minContainer > previous);
        previous = view.style.minContainer;
        const nodes = flat(view);
        const action = nodes.find((n) => n.fieldAction);
        assert.ok(action.press && action.hover);
        assert.equal(
          nodes.filter((n) => n.style.editor).length,
          login ? 2 : Number(!!select),
        );
        if (login) {
          assert.equal(action.fieldAction, "submit");
          assert.equal(invalid.length, 3);
          for (const [index, state] of [view, focus, password].entries()) {
            const error = flat(invalid[index]);
            assert.notDeepEqual(
              error.find((n) => n.slot === "input-control").style.edge,
              flat(state).find((n) => n.slot === "input-control").style.edge,
            );
            assert.ok(
              error
                .filter((n) => n.style.editor)
                .every((n) => n.style.editor.value === ""),
            );
            const tree = flat(state);
            assert.deepEqual(
              tree.filter((n) => n.tag === "label").map((n) => n.editorIndex),
              [0, 1],
            );
            assert.deepEqual(
              tree
                .filter((n) => n.style.editor)
                .map((n) => [n.editorIndex, !!n.style.editor.masked]),
              [
                [0, false],
                [1, true],
              ],
            );
            assert.deepEqual(
              tree
                .filter((n) => n.slot === "input-control")
                .map((n) => !!n.style.ring),
              [index === 1, index === 2],
            );
            if (id === "p-card-2")
              assert.deepEqual(tree.find((n) => n.tag === "a").inlineLink, {
                href: "#",
                underline: true,
              });
          }
        }
        if (select) {
          assert.equal(nodes.filter((n) => n.cardSelect).length, 1);
          assert.equal(
            nodes.find((n) => n.slot === "input-control").style.ring,
            undefined,
          );
          assert.equal(
            flat(focus).find((n) => n.slot === "input-control").style.ring
              .width,
            3,
          );
          assert.deepEqual(
            flat(focus).map((n) => n.slot),
            nodes.map((n) => n.slot),
          );
        }
      }
    }
  }
});

test("field examples preserve dynamic branches and upstream timing", () => {
  const samples = JSON.parse(readFileSync("dist/fields.json"));
  const flat = (n) => [n, ...n.children.flatMap(flat)];
  for (const [mode, groups] of Object.entries(samples)) {
    const search = groups["p-input-group-23"];
    assert.equal(search.delay, 0.5);
    for (const [i, view] of search.views.entries()) {
      const parts = flat(view);
      assert.equal(parts.find((n) => n.period)?.period, i >= 2 ? 1 : undefined);
      assert.equal(parts.find((n) => n.tip).tip.text, "Voice search");
      assert.equal(parts.find((n) => n.style.editor).style.editor.value, "");
    }
    for (const id of ["p-group-2", "p-input-group-8"]) {
      const group = groups[id];
      assert.equal(group.delay, 2);
      assert.equal(group.views.length, 4);
      for (const view of group.views) {
        const parts = flat(view);
        assert.equal(
          parts.find((n) => n.style.editor).style.editor.value,
          "https://coss.com",
        );
        assert.ok(parts.some((n) => n.fieldAction === "copy"));
      }
    }
    const composer = groups["p-group-12"];
    assert.equal(composer.maxWidth, mode.endsWith("compact") ? 290 : 260);
    assert.equal(
      flat(composer.views[0]).find((n) => n.tip).tip.text,
      "Voice Mode",
    );
    for (const [i, view] of groups["p-input-group-19"].views.entries()) {
      const buttons = flat(view).filter((n) => n.slot === "toggle");
      assert.deepEqual(
        buttons.map((n) => n.fieldAction),
        ["toggle0", "toggle1"],
      );
      assert.deepEqual(
        buttons.map((n) => n.style.bg[3] > 0),
        [!!(i & 2), !!(i & 4)],
      );
    }
    for (const id of ["p-field-4", "p-field-6"]) {
      const { views } = groups[id];
      for (const [i, view] of views.entries()) {
        assert.equal(
          flat(view).find((n) => n.slot === "field-error")?.text,
          i >= 2 ? "Please enter a valid email address." : undefined,
        );
        assert.equal(
          view.style.height,
          views[0].style.height + (i >= 2 ? 24 : 0),
        );
      }
    }
  }
});

test("informational field popovers preserve the pinned trigger and paragraph", () => {
  const labels = {
    "p-input-8": "The URL of your website",
    "p-input-group-7": "Min. 8 characters",
    "p-input-group-12": "We'll use this to send you notifications",
  };
  const nodes = (n) => [n, ...n.children.flatMap(nodes)];
  for (const groups of Object.values(
    JSON.parse(readFileSync("dist/fields.json")),
  )) {
    for (const [id, text] of Object.entries(labels)) {
      for (const view of groups[id].views) {
        const parts = nodes(view);
        const trigger = parts.find((n) => n.slot === "popover-trigger");
        assert.ok(trigger.hover && trigger.press);
        if (id === "p-input-group-12")
          assert.equal(parts.find((n) => n.tag === "label").editorIndex, 0);
        assert.equal(trigger.tip.text, text);
        assert.deepEqual(trigger.tip.hint, {
          popover: true,
          side: "top",
          gap: 4,
          delay: 0.3,
          timeout: 0,
        });
        assert.equal(
          !!parts.find((n) => n.style.editor).style.editor.masked,
          id === "p-input-group-7",
        );
      }
    }
  }
});

test("all pinned examples have browser captures in every theme and breakpoint", () => {
  const read = (name) => JSON.parse(readFileSync("dist/" + name + ".json"));
  const inventory = read("registry").examples;
  const report = read("coverage").examples;
  assert.equal(Object.keys(inventory).length, 531);
  assert.deepEqual(Object.keys(report).sort(), Object.keys(inventory).sort());
  for (const id of Object.keys(report))
    assert.deepEqual(
      [...report[id].modes].sort(),
      ["darkcompact", "darkwide", "lightcompact", "lightwide"],
      id,
    );
  const files = read("file-input"),
    toolbar = read("toolbar"),
    combos = read("combobox"),
    particles = read("particles");
  for (const mode of Object.keys(files)) {
    const input = files[mode]["p-input-5"].base;
    assert.deepEqual(
      input.children.map((c) => c.text),
      ["Choose File", "No file chosen"],
    );
    assert.equal(input.children[1].w[0], 1);
    const bar = toolbar[mode]["p-toolbar-1"];
    assert.equal(bar.initial, 1);
    assert.equal(bar.views.length, 4);
    assert.equal(bar.tips.length, 6);
    assert.deepEqual(
      bar.selects[0].rows.map((n) => n.label),
      ["Helvetica", "Arial", "Times New Roman"],
    );
    assert.ok(bar.fonts[2].bounds[2] > bar.fonts[0].bounds[2]);
    const filter = combos[mode]["p-group-23"];
    assert.equal(filter.filters.length, 26);
    assert.deepEqual(filter.spec.defaults, ["Alex Chen", "Sarah Johnson"]);
    const nested = particles[mode]["p-drawer-13"];
    assert.ok(nested.drawerMenu && nested.branches.length === 3);
    const swipe = particles[mode]["p-drawer-14"];
    assert.equal(swipe.trigger.swipe.bounds[3], 322);
    assert.deepEqual(
      swipe.viewport.children[0].style.enter.slide,
      [-1, 0, 0, 0],
    );
  }
});

test("native field views follow the upstream editor plans and capture focus rings", () => {
  const inventory = JSON.parse(readFileSync("dist/registry.json")).examples;
  const fields = JSON.parse(readFileSync("dist/fields.json"));
  const names = Object.keys(inventory).filter((n) => inventory[n].editorPlan);
  assert.equal(names.length, 82);
  assert.ok(!names.includes("p-input-5") && names.includes("p-input-18"));
  assert.equal(Object.keys(fields).length, 4);
  for (const mode of Object.values(fields)) {
    assert.deepEqual(Object.keys(mode), names);
    const validity = mode["p-field-5"];
    assert.equal(validity.plan, "validity");
    for (const [i, view] of validity.views.entries()) {
      const state = Math.floor(i / 2);
      const output = view.children.at(-1);
      const pre = output.children.at(-1).children[0];
      const data = JSON.parse(pre.text);
      assert.equal(output.validityHeight, [512, 512, 544, 544, 528][state]);
      assert.equal(
        data.value,
        [null, "a@b.test", "bad", "", "b@c.test"][state],
      );
      assert.equal(data.state.valid, [null, true, false, false, true][state]);
      assert.equal(data.transitionStatus, state === 4 ? "ending" : undefined);
      assert.equal(data.error !== "", state === 2 || state === 3);
    }
    assert.ok(mode["p-input-group-26"].strength);
    const flat = (n) => [n, ...n.children.flatMap(flat)];
    for (const [id, group] of Object.entries(mode)) {
      for (const view of group.views) {
        const area = flat(view).find((n) => n.slot === "textarea");
        if (!area) continue;
        const auto = id !== "p-textarea-13";
        assert.equal(!!area.flow?.stretch, auto, id);
        assert.equal(!!view.flow?.stretch, auto, id);
        if (id === "p-textarea-6")
          assert.ok(flat(view).find((n) => n.tag === "button").flow.move);
      }
    }
    for (const view of mode["p-field-2"].views) {
      assert.ok(flat(view).find((n) => n.style.editor).style.editor.masked);
      assert.ok(flat(view).some((n) => n.text === "*"));
    }
    for (const id of ["p-form-1", "p-form-2", "p-textarea-6"]) {
      const { views, count, form, maxWidth } = mode[id];
      const message = id === "p-textarea-6";
      const email = id === "p-form-1";
      assert.equal(maxWidth, 256);
      assert.equal(form.delay, 0.8);
      assert.deepEqual(
        form.parts,
        message
          ? ["Message: ", ""]
          : email
            ? ["Email: ", ""]
            : ["Name: ", "\nAge: ", ""],
      );
      const errors = (i) =>
        flat(views[i * (count + 1)])
          .filter((n) => n.slot === "field-error")
          .map((n) => n.text);
      assert.deepEqual(errors(0), []);
      assert.deepEqual(errors(1), [
        message
          ? "This field is required."
          : email
            ? "Please enter a valid email."
            : "Please enter a name.",
      ]);
      if (count === 2) {
        assert.deepEqual(errors(3), [
          "Please enter a name.",
          "Number must be positive.",
        ]);
        assert.deepEqual(errors(4), ["Please enter a number."]);
        assert.deepEqual(errors(5), [
          "Please enter a name.",
          "Please enter a number.",
        ]);
      }
      for (const [i, view] of views.entries()) {
        const nodes = flat(view),
          busy = i >= views.length - count - 1;
        assert.equal(
          nodes.find((n) => n.tag === "button").fieldAction,
          busy ? "disabled" : "submit",
        );
        assert.equal(
          nodes.some((n) => n.period === 1 && n.runs.length > 0),
          busy,
        );
        assert.ok(
          nodes
            .filter((n) => n.style.editor)
            .every((n) => n.style.editor.value === ""),
        );
      }
    }
    const flatten = (n) => [n, ...n.children.flatMap(flatten)];
    const [directory] = mode["p-composer-13"].menus;
    assert.deepEqual(
      directory.sections.map((n) => n.text),
      ["Team members", "Contacts", "Tags"],
    );
    assert.equal(directory.rows.length, 39);
    assert.equal(
      directory.rows.filter(
        (n) => n.kind === "member" && flatten(n.body).some((c) => c.photo),
      ).length,
      8,
    );
    assert.equal(directory.rows.filter((n) => n.chip.icon).length, 2);
    assert.equal(
      directory.rows.find((n) => n.label === "Sarah Lim").description,
      "Clients\nNewsletter",
    );
    const registration = mode["p-field-18"];
    assert.deepEqual(registration.roles, [
      "developer",
      "designer",
      "manager",
      "other",
    ]);
    assert.deepEqual(registration.newsletters, ["null", "on"]);
    assert.equal(registration.form.delay, 0.8);
    for (const [i, view] of registration.views.entries()) {
      const nodes = flatten(view);
      assert.equal(
        nodes.find((n) => n.embedded).embedded.rows.length,
        registration.roles.length,
      );
      assert.ok(
        nodes.some((n) => n.checkedView && n.fieldAction === "newsletter"),
      );
      const mask = Math.floor(i / 3);
      assert.equal(
        nodes.filter((n) => n.slot === "field-error").length,
        (mask & 1) + ((mask >> 1) & 1),
      );
    }
    const code = mode["p-input-group-27"];
    assert.equal(code.delay, 2);
    for (const [i, view] of code.views.entries()) {
      const nodes = flatten(view);
      assert.equal(nodes.find((n) => n.embedded).embedded.rows.length, 5);
      const button = nodes.find((n) => n.fieldAction);
      assert.equal(button.fieldAction, i >= 2 && i < 6 ? "copy" : "disabled");
      if (button.fieldAction === "copy")
        assert.equal(button.tip.text, i >= 4 ? "Copied!" : "Copy to clipboard");
    }
    for (const menu of mode["p-composer-6"].menus)
      for (const row of menu.rows) {
        assert.equal(row.chip.label.text, row.label);
        assert.ok(row.chip.icon.bounds[2] > 0);
      }
    const asyncComposer = mode["p-composer-2"];
    for (const view of asyncComposer.views) {
      const copy = view.children.find((n) => n.fieldCopy);
      const wrap = (width) =>
        copy.style.wraps.findLast(([min]) => width >= min);
      assert.equal(wrap(360)[1], 40);
      assert.equal(wrap(360)[2].split("\n")[1], "menu.");
      assert.equal(wrap(540)[1], 20);
      assert.equal(wrap(540)[2], copy.text);
    }
    const [people] = asyncComposer.menus;
    assert.equal(people.loading.delay, 0.5);
    assert.equal(people.loading.label.text, "Searching...");
    assert.equal(people.loading.period, 1);
    assert.ok(people.loading.spinner.runs.length);
    assert.deepEqual(
      people.rows.map((row) => row.description),
      ["Design", "Engineering", "Product"],
    );
    const [emoji] = mode["p-composer-12"].menus;
    assert.equal(emoji.trigger, ":");
    assert.equal(emoji.lookup.t, undefined);
    assert.equal(emoji.lookup.th.length, 8);
    assert.deepEqual(
      emoji.lookup.like.map((i) => emoji.rows[i].insert),
      ["👍", "❤️", "👎"],
    );
    assert.deepEqual(
      emoji.lookup.thu.map((i) => emoji.rows[i].label).slice(0, 2),
      ["thumbsup", "thumbsdown"],
    );
    assert.equal(emoji.rows.length, 137);
    for (const row of emoji.rows) {
      assert.deepEqual(
        row.layers.map((n) => n.text),
        [row.insert, ":" + row.label + ":"],
      );
    }
    for (const [id, counts] of [
      [1, [4, 2]],
      [2, [3]],
      [5, [8]],
      [6, [4, 2]],
      [10, [2, 2]],
    ]) {
      const group = mode["p-composer-" + id];
      assert.deepEqual(
        group.menus.map((m) => m.rows.length),
        counts,
      );
      assert.equal(group.menus[0].prefix, id === 5);
      for (const m of group.menus) {
        assert.ok(m.gap > 0 && m.height > 0 && m.inset > 0);
        assert.notDeepEqual(m.hot.style.bg, m.idle.style.bg);
        assert.ok(
          m.rows.every((r) => r.layers.some((l) => l.text === r.label)),
        );
      }
    }
    for (const { views, plan, count, limit, strength, prefix } of Object.values(
      mode,
    )) {
      const inputs = flatten(views[0]).filter((n) => n.style.editor);
      assert.equal(inputs.length, count);
      assert.equal(
        count,
        ["fieldset", "profileForm", "registration"].includes(plan) ? 2 : 1,
      );
      assert.equal(
        views.length,
        plan === "validity"
          ? 10
          : plan === "emailForm" || plan === "messageForm"
            ? 6
            : plan === "registration"
              ? 15
              : plan === "profileForm"
                ? 21
                : plan === "counter"
                  ? limit === 280
                    ? 6
                    : 4
                  : plan === "composer"
                    ? 6
                    : plan === "format" || plan === "code"
                      ? 8
                      : [
                            "clear",
                            "email",
                            "search",
                            "copy",
                            "password",
                          ].includes(plan)
                        ? 4
                        : count + 1,
      );
      for (const view of views) {
        const nodes = flatten(view);
        // Focusing or hovering a wide fixture can scroll compact viewports.
        assert.deepEqual(view.x, [0, 0]);
        assert.equal(view.y, 0);
        assert.ok(!nodes.some((n) => n.style.display === "contents"));
        assert.deepEqual(
          nodes.filter((n) => n.style.editor).map((n) => n.editorIndex),
          Array.from({ length: count }, (_, i) => i),
        );
        if (plan === "counter")
          assert.equal(nodes.filter((n) => n.counter).length, 1);
      }
      if (plan === "password") {
        for (const [index, v] of views.entries()) {
          const nodes = flatten(v);
          const editor = nodes.find((n) => n.style.editor).style.editor;
          assert.equal(editor.value, "");
          assert.equal(!!editor.masked, index < 2);
          assert.equal(
            nodes.filter((n) => n.fieldAction === "reveal").length,
            1,
          );
        }
        if (strength) {
          assert.deepEqual(strength.tests, [8, "[0-9]", "[a-z]", "[A-Z]"]);
          assert.equal(strength.states.length, 5);
          for (const [
            score,
            { bar, description, list },
          ] of strength.states.entries()) {
            assert.deepEqual(bar.children[0].w, [score / 4, 0]);
            assert.ok(
              description.text.startsWith(
                ["Enter", "Weak", "Weak", "Medium", "Strong"][score],
              ),
            );
            assert.equal(list.children.length, 4);
          }
        }
      }
      if (plan === "composer") {
        for (const [index, v] of views.entries()) {
          const parts = flatten(v);
          const editor = parts.find((n) => n.style.editor).style.editor;
          assert.ok(editor.multi && editor.placeholder.length > 0);
          assert.equal(editor.value, "");
          assert.equal(
            parts.find((n) => n.slot === "composer-submit").fieldAction,
            index < 2 ? "disabled" : "send",
          );
          assert.equal(
            parts.some((n) => n.counter && n.tag === "p"),
            prefix !== "",
          );
        }
        assert.ok(views[4].bounds[3] >= views[0].bounds[3]);
      }
      if (plan === "clear") {
        assert.ok(flatten(views[0]).some((n) => n.fieldAction === "clear"));
        assert.ok(!flatten(views[2]).some((n) => n.fieldAction));
      }
      assert.ok(!flatten(views[0]).some((n) => n.style.ring));
      assert.equal(
        flatten(views[1]).some((n) => n.style.ring),
        !inputs[0].disabled,
      );
    }
  }
});

test("all upstream tab examples compile every selection in both orientations", () => {
  const read = (name) =>
    JSON.parse(readFileSync("dist/" + name + ".json", "utf8"));
  const examples = Object.keys(read("registry").examples).filter((id) =>
    /^p-tabs-\d+$/.test(id),
  );
  const result = read("tabs"),
    coverage = read("coverage");
  const code = readFileSync("src/components/generated/selections.tsx", "utf8");
  assert.equal(examples.length, 15);
  for (const id of examples) {
    assert.ok(code.includes(JSON.stringify(id)));
    assert.equal(coverage.examples[id].modes.length, 4);
    for (const mode of Object.values(result)) {
      const { views, initial, followsFocus } = mode[id];
      assert.equal(initial, 0);
      assert.equal(followsFocus, false);
      const panels = new Set();
      for (const [i, view] of views.entries()) {
        const panel = view.children.find((x) => x.role === "tabpanel");
        panels.add(panel.children[0].text);
        const list =
          view.children[0].role === "tablist"
            ? view.children[0]
            : view.children[0].children[0];
        const tabs = list.children.filter((n) => n.role === "tab");
        assert.equal(tabs.length, views.length);
        assert.ok(tabs.every((n) => n.hover));
        const indicator = list.children.find((n) => n.slot === "tab-indicator");
        const axis = mode[id].vertical ? 1 : 0;
        assert.ok(
          Math.abs(indicator.bounds[axis] - tabs[i].bounds[axis]) < 1,
          id,
        );
      }
      assert.equal(panels.size, views.length);
    }
  }
});

test("pinned registry accounts for each example and distinguishes generation from verification", () => {
  const read = (name) =>
    JSON.parse(readFileSync("dist/" + name + ".json", "utf8"));
  const inventory = read("registry"),
    coverage = read("coverage"),
    captures = read("particles");
  assert.equal(inventory.revision, revision);
  assert.equal(coverage.revision, revision);
  assert.equal(inventory.components.length, 56);
  assert.equal(Object.keys(inventory.examples).length, 531);
  assert.deepEqual(
    Object.keys(coverage.examples),
    Object.keys(inventory.examples),
  );
  const jsx = readFileSync("src/components/generated/examples.tsx", "utf8");
  const popoverSource = readFileSync(
    "src/components/generated/fields.tsx",
    "utf8",
  );
  for (const [mode, entries] of Object.entries(captures)) {
    const compact = mode.endsWith("compact");
    const flat = (n) => [n, ...n.children.flatMap(flat)];
    for (const [id, trigger] of [
      ["p-drawer-15", "Open chat drawer"],
      ["p-composer-3", "Open composer drawer"],
    ]) {
      const drawer = entries[id];
      assert.ok(coverage.examples[id].modes.includes(mode));
      assert.equal(drawer.trigger.text, trigger);
      const popup = drawer.viewport.children[0];
      assert.equal(popup.style.fillHeight, true);
      assert.equal(drawer.viewport.style.y, 48);
      const history = flat(popup).find((n) => n.slot === "drawer-panel");
      assert.equal(history.children[0].children.length, 32);
      const { views, menus } = popup.children.find(
        (n) => n.composerPlan,
      ).composerPlan;
      assert.equal(views.length, 6);
      assert.equal(views[4].bounds[3] - views[0].bounds[3], compact ? 24 : 0);
      for (const [i, view] of views.entries()) {
        const nodes = flat(view);
        assert.equal(
          nodes.find((n) => n.slot === "composer-input").editorIndex,
          0,
        );
        assert.equal(
          nodes.find((n) => n.slot === "composer-submit").fieldAction,
          i < 2 ? "disabled" : "send",
        );
      }
      assert.deepEqual(
        menus.map((m) => [m.trigger, m.gap, ...m.rows.map((r) => r.label)]),
        [
          ["@", 4, "Alex Morgan", "Sam Rivera"],
          ["/", 4, "Summarize", "Rewrite"],
        ],
      );
    }
    for (const number of [1, 2]) {
      const id = "p-popover-" + number;
      const { trigger, popover, focusedPanel } = entries[id];
      assert.ok(coverage.examples[id].modes.includes(mode));
      assert.ok(popoverSource.includes("function PPopover" + number + "("));
      assert.equal(trigger.text, "Open Popover");
      assert.equal(popover.gap, 4);
      assert.equal(popover.margin, 5);
      assert.deepEqual(popover.bounds.slice(2), [
        320,
        number === 1 ? (compact ? 230 : 214) : compact ? 122 : 118,
      ]);
      const actions = flat(popover).filter((n) => n.fieldAction);
      assert.deepEqual(
        actions.map((n) => n.fieldAction),
        number === 1 ? ["button"] : ["close", "close"],
      );
      assert.ok(actions.every((n) => n.hover));
      if (number === 1) {
        assert.ok(flat(focusedPanel).some((n) => n.style.ring));
        assert.ok(
          flat(popover).some(
            (n) => n.editorIndex === 0 && n.style.editor.multi,
          ),
        );
      } else assert.ok(actions[0].children[0].runs.length);
    }
  }
  const literals = Object.entries(inventory.examples).filter(
    ([, item]) => item.literalControl,
  );
  assert.equal(literals.length, 41);
  assert.equal(inventory.examples["p-button-17"].literalControl, undefined);
  for (const [name, { literalControl }] of literals) {
    assert.ok(jsx.includes('name="' + name + '"'));
    for (const theme of Object.values(captures)) {
      const { control, hover, press } = theme[name];
      assert.equal(
        control.tag,
        literalControl === "Button" ? "button" : "span",
      );
      assert.equal(
        Boolean(hover && press),
        control.tag === "button" && !control.disabled,
      );
    }
  }
  for (const name of [
    "p-alert-dialog-1",
    "p-alert-dialog-2",
    "p-dialog-1",
    "p-dialog-5",
    "p-drawer-11",
    "p-drawer-15",
    "p-composer-3",
    "p-dialog-6",
    "p-preview-card-1",
  ]) {
    assert.deepEqual(coverage.examples[name].modes.sort(), [
      "darkcompact",
      "darkwide",
      "lightcompact",
      "lightwide",
    ]);
    assert.ok(jsx.includes('name="' + name + '"'));
    for (const theme of Object.values(captures)) {
      assert.ok(jsx.includes(JSON.stringify(theme[name].trigger.text)));
    }
  }
  for (const mode of ["dark", "light"]) {
    const wide = captures[mode + "wide"],
      mobile = captures[mode + "compact"];
    for (const key of [mode + "wide", mode + "compact"]) {
      const current = captures[key];
      const { defaultButton: base, body } = read("styles")[key];
      assert.ok(body.bg[3] > 0, "missing application background");
      const generated = current["p-button-1"].control.style;
      for (const prop of ["bg", "text", "radius"])
        assert.deepEqual(base[prop], generated[prop]);
      const item = current["p-button-30"];
      assert.ok(item.control.children[1].runs.length > 0);
      assert.equal(
        item.hover.children[1].bounds[0] - item.control.children[1].bounds[0],
        2,
      );
    }
    for (const id of ["p-alert-dialog-1", "p-alert-dialog-2"]) {
      assert.equal(wide[id].viewport.style.anchor, 0.25);
      assert.equal(mobile[id].viewport.style.anchor, 1);
      assert.equal(
        mobile[id].viewport.children[0].children.at(-1).style.direction,
        "column-reverse",
      );
    }
    for (const id of ["p-dialog-1", "p-dialog-6"]) {
      for (const group of [wide, mobile]) {
        const popup = group[id].viewport.children[0];
        const [, form, close] = popup.children;
        assert.deepEqual(
          close.style.closeOffset,
          group === wide ? [9, 9] : [8, 9],
        );
        assert.ok(close.children[0].runs.length);
        assert.equal(form.initialFocus, 0);
        assert.deepEqual(
          form.views.map((v) =>
            v.children.map((field) => Boolean(field.children[1].style.ring)),
          ),
          [
            [false, false],
            [true, false],
            [false, true],
          ],
        );
        assert.deepEqual(
          form.views[0].children.map(
            (field) => field.children[1].children[0].style.editor.value,
          ),
          ["Margaret Welsh", "@maggie.welsh"],
        );
        const footer = form.children[1];
        assert.equal(
          footer.style.direction,
          group === wide ? "row" : "column-reverse",
        );
        assert.deepEqual(
          footer.children.map((n) => n.submit),
          [false, true],
        );
        assert.equal(footer.style.border, id === "p-dialog-1" ? 1 : 0);
      }
    }
    for (const theme of [wide, mobile]) {
      const compact = theme === mobile;
      for (const id of ["p-sheet-1", "p-sheet-2"]) {
        const sheet = theme[id];
        const popup = sheet.viewport.children[0];
        const inset = !compact && id === "p-sheet-2";
        assert.equal(sheet.viewport.style.anchorX, 1);
        assert.equal(popup.style.gutter, 48);
        assert.deepEqual(
          popup.bounds,
          inset
            ? [560, 16, 448, 768]
            : compact
              ? [48, 0, 342, 800]
              : [576, 0, 448, 800],
        );
        const description = popup.children[0].children[1];
        assert.equal(
          description.style.breaks.findLast(
            (row) => row[0] <= description.style.width,
          )[1],
          40,
        );
        const form = popup.children[1];
        assert.equal(form.initialFocus, 0);
        assert.equal(form.views.length, 3);
        assert.equal(form.children[1].children[1].submit, true);
      }
      const walk = (n) => [n, ...n.children.flatMap(walk)];
      assert.ok(theme["p-dialog-2"].viewport.children[0].menuTrigger);
      assert.ok(jsx.includes("<Dialog2 onSelect={open}/>"));
      const compose = theme["p-dialog-4"];
      assert.equal(compose.branches.length, 2);
      const [dialog, alert] = compose.branches.map(
        (b) => b.viewport.children[0],
      );
      assert.ok(dialog.confirmDraft && alert.confirmation);
      assert.match(
        readFileSync("src/components/generated/fields.tsx", "utf8"),
        /function DialogPanel4\([^\n]+height=\{p\[\d+\]\[0\]\.minHeight!\}/,
      );
      const draft = dialog.children.find((n) => n.tag === "form");
      assert.equal(draft.initialFocus, 0);
      assert.equal(draft.views.length, 2);
      for (const view of draft.views) {
        const editor = walk(view).find((n) => n.style.editor);
        assert.ok(editor.style.editor.multi && editor.flow.stretch);
        assert.equal(editor.style.height, compact ? 82 : 70);
      }
      assert.deepEqual(
        [dialog, alert].map(
          (surface) => walk(surface).find((n) => n.finish).text,
        ),
        ["Send", "Discard"],
      );
      assert.ok(
        jsx.includes("confirmDraft={back=><PDialog4Branch1 onBack={back}/>}"),
      );
      const menu = walk(theme["p-drawer-11"].viewport);
      const links = menu.filter((n) => n.tag === "a");
      assert.deepEqual(
        links.map((n) => n.text),
        ["Home", "Profile", "Settings", "Sign out"],
      );
      assert.ok(
        links.every(
          (n) =>
            n.slot === "drawer-close" &&
            n.hot &&
            n.style.justify === "flow-start",
        ),
      );
      const terms = walk(theme["p-dialog-5"].viewport);
      assert.ok(terms.find((n) => n.slot === "dialog-popup").style.fillHeight);
      assert.equal(
        terms.filter((n) => n.tag === "li" && n.style.breaks.length).length,
        4,
      );
      assert.equal(
        terms.filter((n) => n.tag === "p" && n.style.breaks.length).length,
        15,
      );
      assert.ok(terms.find((n) => n.text === "I agree").passive);
      const profile = theme["p-drawer-10"].branches;
      assert.equal(coverage.examples["p-drawer-10"].modes.length, 4);
      assert.ok(jsx.includes("export function PDrawer10("));
      assert.deepEqual(
        profile.map((b) => b.trigger.text),
        ["Default footer", "Bare footer"],
      );
      for (const [index, branch] of profile.entries()) {
        const popup = branch.viewport.children[0];
        assert.deepEqual(
          popup.bounds,
          compact ? [48, 0, 342, 800] : [560, 16, 448, 768],
        );
        assert.deepEqual(popup.style.enter.slide, [1, 0, compact ? 0 : 16, 0]);
        const form = popup.children.find((n) => n.tag === "form");
        assert.equal(form.initialFocus, -1);
        assert.equal(form.views.length, 3);
        assert.deepEqual(
          form.views.map((v) =>
            v.children.map((field) => !!field.children[1].style.ring),
          ),
          [
            [false, false],
            [true, false],
            [false, true],
          ],
        );
        const footer = form.children[1];
        assert.equal(
          footer.style.direction,
          compact ? "column-reverse" : "row",
        );
        assert.equal(footer.style.height, (compact ? 113 : 65) + index * 3);
        assert.equal(footer.style.border, 1 - index);
        assert.deepEqual(
          footer.children.map((n) => n.text),
          ["Cancel", "Save"],
        );
        assert.ok(footer.children[1].passive && !footer.children[1].submit);
      }
      for (const name of [
        "p-drawer-7",
        "p-drawer-8",
        "p-dialog-3",
        "p-drawer-12",
      ]) {
        assert.equal(coverage.examples[name].modes.length, 4);
        const { branches, nested, responsive } = theme[name];
        assert.equal(branches.length, name === "p-drawer-7" ? 3 : 2);
        const surfaces = branches.map((b) => b.viewport.children[0]);
        if (name === "p-drawer-12") {
          assert.ok(responsive);
          assert.deepEqual(
            surfaces.map((n) => n.slot),
            ["dialog-popup", "drawer-popup"],
          );
          const mobileForm = surfaces[1].children.find((n) => n.tag === "form");
          assert.equal(mobileForm.views[0].style.height, compact ? 160 : 148);
          assert.equal(mobileForm.children[1].style.height, compact ? 104 : 96);
          for (const surface of surfaces) {
            const form = surface.children.find((n) => n.tag === "form");
            assert.equal(form.views.length, 3);
            assert.deepEqual(
              form.children[1].children.map((n) => n.text),
              ["Cancel", "Save"],
            );
          }
        } else {
          assert.ok(nested);
          for (const [i, surface] of surfaces.slice(0, -1).entries()) {
            const trigger = walk(surface).find((n) => n.nextLevel);
            assert.equal(trigger.nextLevel, i + 1);
            assert.equal(trigger.text, branches[i + 1].trigger.text);
            assert.equal(surface.style.stack.length, surfaces.length - i - 1);
          }
          if (name === "p-drawer-7") {
            assert.deepEqual(
              surfaces[0].style.stack.map((row) => row.slice(0, 3)),
              [
                [0.95, 0, -23],
                [0.9, 0, -46],
              ],
            );
          } else {
            const form = surfaces[1].children.find((n) => n.tag === "form");
            assert.equal(form.views.length, 3);
            assert.equal(form.children[1].children[1].passive, true);
          }
        }
      }
      for (const num of [1, 2, 3, 4, 5, 6, 9]) {
        const id = "p-drawer-" + num;
        const demo = theme[id];
        const drawers = demo.branches ?? [demo];
        assert.equal(coverage.examples[id].modes.length, 4);
        assert.ok(jsx.includes("export function PDrawer" + num + "("));
        const inset = num === 4 && !compact ? 16 : 0;
        const transforms = drawers.map(
          (b) => b.viewport.children[0].style.enter.slide,
        );
        if (num === 4 || num === 5) {
          assert.deepEqual(transforms, [
            [1, 0, inset, 0],
            [-1, 0, -inset || 0, 0],
            [0, -1, 0, -inset || 0],
            [0, 1, 0, inset],
          ]);
          assert.deepEqual(
            drawers.map((b) => b.trigger.text),
            ["Right", "Left", "Top", "Bottom"],
          );
        } else
          assert.deepEqual(transforms, [
            num === 3 ? [1, 0, 0, 0] : [0, 1, 0, 0],
          ]);
        for (const { viewport } of drawers) {
          const popup = viewport.children[0];
          assert.equal(popup.style.durations[0], 0.45);
          const bar = popup.children.find((n) => n.slot === "drawer-bar");
          assert.equal(!!bar, num === 1 || num === 6 || num === 9);
          if (bar)
            assert.deepEqual(
              [bar.style.handle.width, bar.style.handle.height],
              [48, 4],
            );
          if (num === 9) {
            assert.deepEqual(popup.style.snap, { peek: 300, opacity: 0 });
            const copy = popup.children[0].children.find(
              (n) => n.slot === "drawer-description",
            );
            assert.ok(copy.style.breaks.some((row) => row.some((n) => n < 0)));
          }
          if (num === 6 || num === 9) {
            const scroll = popup.children[1];
            assert.equal(popup.style.fillHeight, true);
            assert.equal(popup.style.scrollFade, 24);
            const rows =
              scroll.children[0].children[0].children[0].children[0].children;
            assert.equal(rows.length, 48);
            assert.ok(rows.every((row) => row.style.height === 48));
          }
        }
      }
      const { group, branches } = theme["p-sheet-3"];
      for (const { viewport } of branches) {
        const scroll = viewport.children[0].children[1];
        const paragraph =
          scroll.children[0].children[0].children[0].children[0];
        const { breaks, width, height, line } = paragraph.style;
        const [min, h, ...offsets] = breaks.findLast((row) => row[0] <= width);
        assert.ok(min > 0);
        assert.equal(h, height);
        assert.equal((offsets.length + 1) * line, height);
        const bytes = Buffer.from(paragraph.text);
        for (const offset of offsets) assert.equal(bytes[offset - 1], 32);
      }
      assert.equal(group.style.gap, 8);
      assert.deepEqual(
        branches.map((b) => b.trigger.text),
        group.children.map((c) => c.text),
      );
      assert.deepEqual(
        branches.map((b) => {
          const { dx, dy } = b.viewport.children[0].style.enter;
          return [dx, dy];
        }),
        [
          [32, 0],
          [-32, 0],
          [0, -32],
          [0, 32],
        ],
      );
      assert.deepEqual(
        branches.map((b) => b.viewport.children[0].style.sides),
        [
          [0, 0, 0, 1],
          [0, 1, 0, 0],
          [0, 0, 1, 0],
          [1, 0, 0, 0],
        ],
      );
      for (let i = 1; i <= 3; i++) {
        assert.ok(jsx.includes("export function PSheet" + i + "("));
        assert.equal(coverage.examples["p-sheet-" + i].modes.length, 4);
      }
    }
    const card = wide["p-preview-card-1"].card;
    assert.equal(card.style.width, 256);
    assert.equal(
      card.children[0].children[0].children[1].text.split("\n").length,
      3,
    );
    assert.ok(
      coverage.examples["p-preview-card-1"].unsupported.some((prop) =>
        prop.includes("box-shadow"),
      ),
    );
  }
});

test("gallery includes every upstream component family", () => {
  const examples = new Set();
  for (const name of ["Gallery.client", "Catalog"]) {
    const path = "src/demo/" + name + ".tsx";
    const source = ts.createSourceFile(
      path,
      readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
    );
    function visit(node) {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
        examples.add(node.tagName.getText(source).replace(/^C\./, ""));
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  if (examples.has("Calendar1")) examples.add("Calendar");
  if (examples.has("Skeleton1")) examples.add("Skeleton");
  if (examples.has("Toast1")) examples.add("Toast");
  if (examples.has("Toolbar1")) examples.add("Toolbar");
  for (const file of readdirSync("../upstream").filter((file) =>
    file.endsWith(".tsx"),
  )) {
    const component = file
      .slice(0, -4)
      .split("-")
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join("");
    assert.ok(examples.has(component), "Missing example for " + file);
  }
});

function collect(body) {
  const file = ts.createSourceFile(
    "src/demo/Probe.tsx",
    'import {Button as Action} from "../components/ui";' + body,
    ts.ScriptTarget.Latest,
    true,
  );
  const found = [];
  inline.collect(ts, file, (name) => found.push(name) - 1);
  return found;
}
test("collect both alternatives and leave unrelated className props alone", () => {
  assert.deepEqual(
    collect(
      '<Action className={hot?"bg-red-500":"bg-blue-500"}>Save</Action>; <Other className={runtime}/>;',
    ),
    ["bg-red-500", "bg-blue-500"],
  );
});
test("dynamic strings fail before compilation", () => {
  assert.throws(
    () => collect('<Action className={prefix+"-500"}/>'),
    /literal/,
  );
});
test("reject valid Tailwind outside the native subset and invalid tokens", async () => {
  for (const token of [
    "shadow-lg",
    "md:bg-white",
    "typo",
    "text-ellipsis",
    "w-screen",
  ]) {
    await assert.rejects(
      validate([token], '@import "tailwindcss" source(none);', {
        base: process.cwd(),
        onDependency() {},
      }),
      /Unsupported native/,
    );
  }
});
test("inline JSX lowers conditional classes and text without a gallery dependency", () => {
  const file = ts.createSourceFile(
    "src/demo/Probe.tsx",
    'import { Button } from "../components/ui"; <Button className={on?"bg-white":"bg-black"}>{on?"On":"Off"}</Button>',
    ts.ScriptTarget.Latest,
    true,
  );
  const result = ts.transform(file, [
    (ctx) => (node) =>
      inline.transform(ts, node, (s) => (s === "bg-white" ? 0 : 1), ctx),
  ]);
  const output = ts.createPrinter().printFile(result.transformed[0]);
  result.dispose();
  assert.doesNotMatch(output, /className|bg-white/);
  assert.match(output, /styleId=\{on \? 0 : 1\}/);
  assert.match(output, /content=\{on \? "On" : "Off"\}/);
});
