import React from "@rbxts/react";
import { BelowMd } from "./shared";
import { colors, Decor, Glyph, label, Region, Rule } from "./Selection";

type Layout = {
  width: number;
  height: number;
  origins: number[][];
  first: number[];
  dx: number;
  dy: number;
  outside: boolean;
  divider?: { box: number[]; color: number[] };
  arrows?: number[][];
};
type Marker = {
  half?: boolean;
  size: number;
  bottom: number;
  color: number[];
  strike: boolean;
};
export interface CalendarPlan {
  geometry: Layout;
  medium?: Layout;
  mode: "single" | "multiple" | "range";
  initial: number[];
  startOffset?: number;
  selectsToday?: boolean;
  excluded?: { weekdays: number[]; intervals: number[][] };
  decorations: Marker[];
}
type Arrow = { button: Rule; icon: Rule };
export const CalendarToday = React.createContext<DateTime | undefined>(
  undefined,
);
const seconds = 86400;
// Use civil day numbers for selection so daylight-saving changes never
// shorten or lengthen a range. Only the initial date uses the local zone.
function firstDay(month: number) {
  return (
    DateTime.fromUniversalTime(math.floor(month / 12), (month % 12) + 1, 1)
      .UnixTimestamp / seconds
  );
}
function weekday(day: number) {
  return (day + 4) % 7;
}
function firstWeek(year: number) {
  const jan = firstDay(year * 12);
  return jan - weekday(jan);
}
function weekNumber(day: number, year: number) {
  const following = firstWeek(year + 1);
  return (
    1 + math.floor((day - (day >= following ? following : firstWeek(year))) / 7)
  );
}
function blocked(plan: CalendarPlan, today: number, day: number) {
  const rule = plan.excluded;
  return (
    rule !== undefined &&
    (day <= today ||
      rule.weekdays.includes(weekday(day)) ||
      rule.intervals.some(([a, b]) => day >= today + a && day <= today + b))
  );
}
function choose(
  plan: CalendarPlan,
  today: number,
  old: number[],
  date: number,
) {
  if (plan.mode === "multiple")
    return old.includes(date) ? old.filter((d) => d !== date) : [...old, date];
  if (plan.mode === "single") return old[0] === date ? [] : [date];
  const [from, to] = old;
  if (from === undefined) return [date, date];
  if (from === date && to === date) return [];
  if (date === from || date === to) return [date, date];
  const following = date < from ? [date, to ?? from] : [from, date];
  if (plan.excluded) {
    for (let i = following[0]; i <= following[1]; i++)
      if (blocked(plan, today, i)) return [date];
  }
  return following;
}
function modifier(
  plan: CalendarPlan,
  today: number,
  day: number,
  selection: number[],
) {
  if (blocked(plan, today, day)) return 6;
  if (plan.mode !== "range") return selection.includes(day) ? 1 : 0;
  const [start, finish] = selection;
  if (start === undefined || day < start || day > (finish ?? start)) return 0;
  if (start === finish) return 5;
  return day === start ? 2 : day === finish ? 4 : 3;
}
function rgba(c: number[]) {
  return {
    BackgroundColor3: Color3.fromRGB(c[0], c[1], c[2]),
    BackgroundTransparency: 1 - c[3] / 255,
    BorderSizePixel: 0,
  };
}
function useHover() {
  const [over, update] = React.useBinding(false);
  return {
    over,
    change: {
      GuiState: (n: TextButton) =>
        update(
          n.GuiState === Enum.GuiState.Hover ||
            n.GuiState === Enum.GuiState.Press,
        ),
    },
  };
}
function ArrowButton({
  name,
  arrow,
  position,
  go,
}: {
  name: string;
  arrow: Arrow;
  position?: number[];
  go: () => void;
}) {
  const s = arrow.button;
  const { over, change } = useHover();
  return (
    <textbutton
      key={name}
      {...colors(s, over)}
      Text=""
      AutoButtonColor={false}
      Position={position ? UDim2.fromOffset(position[0], position[1]) : s.pos}
      Size={s.size}
      ZIndex={3}
      Change={change}
      Event={{ Activated: go }}
    >
      <Decor s={s} />
      <Glyph s={arrow.icon} />
    </textbutton>
  );
}
function ResetButton({ s, go }: { s: Rule; go: () => void }) {
  const { over, change } = useHover();
  return (
    <textbutton
      key="Reset"
      {...colors(s, over)}
      {...label(s, over)}
      AutoButtonColor={false}
      Position={s.pos}
      Size={s.size}
      Change={change}
      Event={{ Activated: go }}
    >
      <Decor s={s} />
    </textbutton>
  );
}
const Day = React.memo(function ({
  name,
  s,
  x,
  y,
  value,
  day,
  marker,
  current,
  disabled,
  pick,
}: {
  name: string;
  s: Rule;
  x: number;
  y: number;
  value: number;
  day: number;
  marker: Marker;
  current: boolean;
  disabled: boolean;
  pick: (date: number) => void;
}) {
  const { over, change } = useHover();
  return (
    <textbutton
      key={name}
      {...colors(s, over)}
      {...label(s, over)}
      Text={tostring(value)}
      AutoButtonColor={false}
      Interactable={!disabled}
      Size={s.size}
      Position={s.pos.add(UDim2.fromOffset(x, y))}
      Change={change}
      Event={{ Activated: () => pick(day) }}
    >
      <Decor s={s} />
      {current && (
        <frame
          key="Today"
          {...rgba(marker.color)}
          Size={UDim2.fromOffset(marker.size, marker.size)}
          AnchorPoint={new Vector2(0.5, 1)}
          Position={new UDim2(0.5, 0, 1, -marker.bottom + 1)}
        >
          <uicorner CornerRadius={new UDim(1, 0)} />
        </frame>
      )}
      {marker.strike && (
        <frame
          key="Strike"
          BackgroundColor3={s.base.fg}
          BackgroundTransparency={s.base.ft}
          BorderSizePixel={0}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.5, 0.5)}
          Size={UDim2.fromOffset(
            math.round(s.px * (value < 10 ? 0.56 : 1.12)),
            1,
          )}
        />
      )}
    </textbutton>
  );
});
export function DateGrid({
  onSelect,
  order,
  plan,
  days,
  weekdays,
  title,
  arrows,
  reset,
  week,
}: {
  onSelect?: (d: DateTime) => void;
  order?: number;
  plan: CalendarPlan;
  days: Rule[];
  weekdays: Rule[];
  title: Rule;
  arrows: Arrow[];
  reset?: Rule;
  week?: Rule;
}) {
  const below = React.useContext(BelowMd);
  const g = (below ? plan.medium : undefined) ?? plan.geometry;
  const fixed = React.useContext(CalendarToday);
  const today = React.useMemo(() => {
    const d = fixed ? fixed.ToUniversalTime() : DateTime.now().ToLocalTime();
    return (
      DateTime.fromUniversalTime(d.Year, d.Month, d.Day).UnixTimestamp / seconds
    );
  }, [fixed]);
  function monthOf(day: number) {
    const date = DateTime.fromUnixTimestamp(day * seconds).ToUniversalTime();
    return date.Year * 12 + date.Month - 1;
  }
  const [month, navigate] = React.useState(() =>
    monthOf(today + (plan.startOffset ?? 0)),
  );
  const [selection, update] = React.useState(() =>
    plan.initial.map((i) => today + i),
  );
  const pick = React.useCallback(
    (day: number) => {
      if (blocked(plan, today, day)) return;
      update((old) => choose(plan, today, old, day));
      onSelect?.(DateTime.fromUnixTimestamp(day * seconds));
    },
    [plan, today, onSelect],
  );
  const count = g.origins.size();
  return (
    <frame
      key="Calendar"
      LayoutOrder={order}
      Size={UDim2.fromOffset(
        g.width,
        reset ? reset.pos.Y.Offset + reset.size.Y.Offset : g.height,
      )}
      BackgroundTransparency={1}
    >
      {reset && (
        <ResetButton
          s={reset}
          go={() => {
            navigate(monthOf(today));
            if (plan.selectsToday) update([today]);
          }}
        />
      )}
      <ArrowButton
        name="Previous"
        arrow={arrows[0]}
        position={g.arrows?.[0]}
        go={() => navigate(month - count)}
      />
      <ArrowButton
        name="Next"
        arrow={arrows[1]}
        position={g.arrows?.[1]}
        go={() => navigate(month + count)}
      />
      {g.origins.map(([x, y], m) => {
        const start = firstDay(month + m),
          after = firstDay(month + m + 1),
          begin = start - weekday(start);
        const prev = firstDay(month + m - 1);
        const heading = DateTime.fromUnixTimestamp(
          start * seconds,
        ).FormatUniversalTime("MMMM YYYY", "en-us");
        const divider = g.divider;
        const cells: React.Element[] = [];
        if (divider && m > 0) {
          cells.push(
            <frame
              key="Divider"
              {...rgba(divider.color)}
              Position={UDim2.fromOffset(divider.box[0], divider.box[1])}
              Size={UDim2.fromOffset(divider.box[2], divider.box[3])}
            />,
          );
        }
        for (let i = 0; i < 42; i++) {
          const day = begin + i,
            row = math.floor(i / 7);
          const outside = day < start || day >= after;
          if (i % 7 === 0 && week) {
            cells.push(
              <textlabel
                key={"Week" + row}
                {...colors(week)}
                {...label(week)}
                Text={tostring(weekNumber(day, math.floor((month + m) / 12)))}
                Size={week.size}
                Position={week.pos.add(UDim2.fromOffset(0, g.dy * row))}
              >
                <Decor s={week} />
              </textlabel>,
            );
          }
          if (outside && !g.outside) continue;
          const value =
            day - (day < start ? prev : day >= after ? after : start) + 1;
          const state = modifier(plan, today, day, selection);
          const index = state + (outside ? 7 : 0);
          const name = "Cell" + (i + 1);
          cells.push(
            <Day
              key={name}
              name={name}
              s={days[index]}
              x={g.first[0] + (i % 7) * g.dx}
              y={g.first[1] + row * g.dy}
              value={value}
              day={day}
              marker={plan.decorations[index]}
              current={day === today}
              disabled={state === 6}
              pick={pick}
            />,
          );
        }
        return (
          <frame
            key={"Month" + (m + 1)}
            Position={UDim2.fromOffset(x, y)}
            Size={UDim2.fromOffset(
              g.dx * (week ? 8 : 7),
              g.first[1] + 6 * g.dy,
            )}
            BackgroundTransparency={1}
          >
            <textlabel
              key="Heading"
              {...colors(title)}
              {...label(title)}
              Text={heading}
              TextXAlignment={
                title.leading !== undefined
                  ? Enum.TextXAlignment.Left
                  : Enum.TextXAlignment.Center
              }
              Position={title.pos}
              Size={title.size}
            >
              <Decor s={title} />
            </textlabel>
            {weekdays.map((s, i) => (
              <Region key={"Header" + i} name={"Header" + i} s={s} />
            ))}
            {cells}
          </frame>
        );
      })}
    </frame>
  );
}
