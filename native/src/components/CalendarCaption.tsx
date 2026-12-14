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
type SelectLayout = { align: boolean };
type Layout = SearchLayout | SelectLayout;
export type CaptionPlan = {
  start: number;
  end?: number;
  months?: string[];
  throughDecember?: boolean;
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
  month?: SearchRules | SelectRules;
  year: SearchRules | SelectRules;
};

function Control({
  rules: r,
  layout,
  choices,
  initial,
  choose,
}: {
  rules: SearchRules | SelectRules;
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
    return (
      <NativeSelect
        trigger={r.normal}
        initial={[]}
        value={choices.indexOf(initial)}
        onValueChange={choose}
        options={choices}
        optionText={r.line}
        disabled={false}
        decor={<></>}
        caption={() => <Glyph s={r.icon} />}
        dynamic={r.value}
        rows={[{ s: r.row, disabled: false, label: "", body: () => <></> }]}
        panel={{ ...panel, size: new UDim2(panel.size.X, new UDim(0, height)) }}
        align={layout.align}
        mark={<Glyph s={r.mark} />}
        up={{ box: r.up, icon: () => <Glyph s={r.upIcon} /> }}
        down={{ box: r.down, icon: () => <Glyph s={r.downIcon} /> }}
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
          rules={rules.month!}
          layout={plan.month!}
          choices={months!}
          initial={plan.months![month % 12]}
          choose={(i) => navigate(math.max(plan.start, year * 12 + offset + i))}
        />
      )}
      <Control
        key="Year"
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
