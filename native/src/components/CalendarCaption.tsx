import React from "@rbxts/react";
import { NativeSelect } from "./NativeSelect";
import { Completion } from "./Completion";
import { colors, Decor, Glyph, label, Rule } from "./Selection";

type SearchLayout = {
  gap: number;
  cap: number;
  inset: number;
  pad: number;
  gutter: number;
};
type SelectLayout = {
  align: boolean;
  widths?: number[];
  inset?: number;
  padding?: number;
};
type Layout = SearchLayout | SelectLayout;
export type CaptionPlan = {
  start: number;
  end?: number;
  months?: string[];
  throughDecember?: boolean;
  center?: number;
  gap?: number;
  month?: Layout;
  year: Layout;
};
type SearchRules = Record<
  | "normal"
  | "focus"
  | "field"
  | "toggle"
  | "icon"
  | "panel"
  | "row"
  | "line"
  | "mark"
  | "check"
  | "empty",
  Rule
>;
type ListRules = Record<
  "normal" | "value" | "icon" | "panel" | "row" | "focus",
  Rule
>;
type SelectRules = Record<
  | "normal"
  | "value"
  | "icon"
  | "panel"
  | "row"
  | "line"
  | "mark"
  | "up"
  | "down"
  | "upIcon"
  | "downIcon",
  Rule
>;
export type CaptionRules = {
  label?: Rule;
  month?: SearchRules | SelectRules | ListRules;
  year: SearchRules | SelectRules | ListRules;
};

function Control({
  rules: r,
  layout,
  placement,
  choices,
  initial,
  choose,
}: {
  rules: SearchRules | SelectRules | ListRules;
  placement?: { x: number; width: number };
  layout: Layout;
  choices: string[];
  initial: string;
  choose: (index: number) => void;
}) {
  if ("value" in r && "align" in layout) {
    const panel = r.panel;
    const height =
      2 * (panel.border + r.row.pos.Y.Offset) +
      choices.size() * r.row.size.Y.Offset;
    const list = "focus" in r;
    const trigger = (s: Rule) =>
      placement
        ? {
            ...s,
            pos: UDim2.fromOffset(placement.x, s.pos.Y.Offset),
            size: UDim2.fromOffset(placement.width, s.size.Y.Offset),
          }
        : s;
    const icon = placement
      ? {
          ...r.icon,
          pos: UDim2.fromOffset(
            placement.width + layout.inset!,
            r.icon.pos.Y.Offset,
          ),
        }
      : r.icon;
    const value = placement
      ? {
          ...r.value,
          size: UDim2.fromOffset(
            icon.pos.X.Offset - layout.padding!,
            r.value.size.Y.Offset,
          ),
        }
      : r.value;
    return (
      <NativeSelect
        trigger={trigger(r.normal)}
        openTrigger={list ? trigger(r.focus) : undefined}
        listbox={list}
        initial={[]}
        value={choices.indexOf(initial)}
        onValueChange={choose}
        options={choices}
        optionText={list ? undefined : r.line}
        disabled={false}
        decor={<></>}
        caption={() => <Glyph s={icon} />}
        dynamic={value}
        rows={[{ s: r.row, disabled: false, label: "", body: () => <></> }]}
        panel={{ ...panel, size: new UDim2(panel.size.X, new UDim(0, height)) }}
        align={layout.align}
        mark={list ? undefined : <Glyph s={r.mark} />}
        up={
          list ? undefined : { box: r.up, icon: () => <Glyph s={r.upIcon} /> }
        }
        down={
          list
            ? undefined
            : { box: r.down, icon: () => <Glyph s={r.downIcon} /> }
        }
      />
    );
  }
  if (!("field" in r) || !("cap" in layout)) error("Invalid calendar dropdown");
  return (
    <Completion
      key={initial}
      spec={{
        ...layout,
        choices,
        initial,
        auto: true,
        focusOpen: true,
        combo: true,
        disabled: false,
        selectOnFocus: true,
      }}
      displayOrder={101}
      normal={r.normal}
      field={r.field}
      focus={r.focus}
      toggle={{ s: r.toggle, icon: () => <Glyph s={r.icon} /> }}
      panel={r.panel}
      empty={r.empty}
      emptyText={r.empty}
      groups={[{ rows: [{ s: r.row, lines: [r.line] }] }]}
      indicator={{ s: r.mark, icon: () => <Glyph s={r.check} /> }}
      onPick={(value) => {
        const index = choices.indexOf(value);
        if (index >= 0) choose(index);
      }}
    />
  );
}

export function CalendarCaption({
  plan,
  rules,
  month,
  lastMonth,
  navigate,
}: {
  plan: CaptionPlan;
  rules: CaptionRules;
  month: number;
  lastMonth: number;
  navigate: (value: number) => void;
}) {
  const first = math.floor(plan.start / 12),
    last = math.floor(lastMonth / 12);
  const year = math.floor(month / 12);
  const years = React.useMemo(() => {
    const items: string[] = [];
    for (let y = first; y <= last; y++) items.push(tostring(y));
    return items;
  }, [first, last]);
  const months = React.useMemo(
    () =>
      plan.throughDecember
        ? plan.months
        : plan.months?.filter(
            (_, index) =>
              year * 12 + index >= plan.start && year * 12 + index <= lastMonth,
          ),
    [year, plan, lastMonth],
  );
  // Native HTML captions shrink-wrap changing text and center as a pair.
  let monthBox: { x: number; width: number } | undefined,
    yearBox: { x: number; width: number } | undefined;
  if (
    plan.center !== undefined &&
    plan.month &&
    "align" in plan.month &&
    "align" in plan.year
  ) {
    const mw = plan.month.widths![month % 12],
      yw = plan.year.widths![year - first];
    const x = plan.center - (mw + plan.gap! + yw) / 2;
    // UDim offsets truncate. Snap shared CSS edges together to retain the gap.
    const left = math.round(x);
    const right = 2 * plan.center - left;
    const split = math.round(x + mw);
    const yearLeft = split + plan.gap!;
    monthBox = { x: left, width: split - left };
    yearBox = { x: yearLeft, width: right - yearLeft };
  }
  const s = rules.label;
  const offset = plan.throughDecember ? 0 : math.max(0, plan.start - year * 12);
  return (
    <>
      {s ? (
        <textlabel
          key="MonthName"
          {...colors(s)}
          {...label(s)}
          Text={DateTime.fromUniversalTime(
            year,
            (month % 12) + 1,
            1,
          ).FormatUniversalTime("MMM", "en-us")}
          Size={s.size}
          Position={s.pos}
        >
          <Decor s={s} />
        </textlabel>
      ) : (
        <Control
          key="Month"
          placement={monthBox}
          rules={rules.month!}
          layout={plan.month!}
          choices={months!}
          initial={plan.months![month % 12]}
          choose={(i) => navigate(math.max(plan.start, year * 12 + offset + i))}
        />
      )}
      <Control
        key="Year"
        placement={yearBox}
        rules={rules.year}
        layout={plan.year}
        choices={years}
        initial={tostring(year)}
        choose={(i) =>
          navigate(
            math.clamp((first + i) * 12 + (month % 12), plan.start, lastMonth),
          )
        }
      />
    </>
  );
}
