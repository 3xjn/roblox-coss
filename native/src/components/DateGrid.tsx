import React from "@rbxts/react";
import {
  CalendarTime,
  CalendarTimeRules,
  CalendarTimePlan,
} from "./CalendarTime";
import { CalendarCaption, CaptionRules, CaptionPlan } from "./CalendarCaption";
import { ScrollBox } from "./ScrollBox";
import { AnchoredSurface } from "./AnchoredSurface";
import { FieldScope } from "./Editor";
import { BelowMd } from "./shared";
import { colors, Decor, Glyph, label, Region, Rule } from "./Selection";

type Layout = {
  width: number;
  height: number;
  origins: number[][];
  first: number[];
  dx: number;
  dy: number;
  emptyWeek?: number;
  monthGap?: number;
  outside: boolean;
  divider?: { box: number[]; color: number[] };
  arrows?: number[][];
};
type Marker = {
  half?: boolean;
  size: number;
  bottom: number;
  color: number[];
  hideToday?: boolean;
  strike: boolean;
  strikeWidths?: number[];
};
type DateExpr = {
  months: number;
  days: number;
  edge?: "startOfMonth" | "endOfMonth" | "startOfYear" | "endOfYear";
};
type CalendarField = {
  width: number;
  height: number;
  x: number;
  y: number;
  type: "date" | "time";
  initial: string;
};
type PickerLayout = {
  format: "PPP" | "LLL dd, y" | "MMM d" | "yyyy-MM-dd";
  badges?: { widths: number[]; limit: number; gap: number; right: number };
  top?: number;
  fixed?: number;
  alignOffset: number;
  gap: number;
  x: number;
  y: number;
  align: "center" | "start";
  controlled: boolean;
  closeOnSelect: boolean;
};
type PickerRules = Record<"trigger" | "icon" | "open" | "surface", Rule> & {
  value?: Rule;
  placeholder?: Rule;
  heading?: Rule;
};
type PricePlan = {
  days: number;
  min: number;
  max: number;
  threshold: number;
  prefix: string;
  top: number;
  height: number;
};
type PriceRules = Record<
  "low" | "lowSelected" | "normal" | "normalSelected",
  Rule
>;
export const CalendarRandom = React.createContext<() => number>(() =>
  math.random(),
);
export interface CalendarPlan {
  pricing?: PricePlan;
  appointments?: {
    width: number;
    height: number;
    disabled: boolean[];
    divider: { box: number[]; color: number[] };
  };
  time?: CalendarTimePlan;
  caption?: CaptionPlan;
  picker?: PickerLayout;
  field?: CalendarField;
  panel?: {
    width: number;
    height: number;
    x: number;
    y: number;
    divider: { box: number[]; color: number[] };
    choices: DateExpr[][];
  };
  geometry: Layout;
  medium?: Layout;
  mode: "single" | "multiple" | "range";
  initial: number[];
  startOffset?: number;
  selectsToday?: boolean;
  excluded?:
    | { afterToday: true; beforeToday?: false }
    | { beforeToday: true; afterToday?: false }
    | {
        beforeToday?: false;
        afterToday?: false;
        weekdays: number[];
        intervals: number[][];
      };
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
function monthOf(day: number) {
  const date = DateTime.fromUnixTimestamp(day * seconds).ToUniversalTime();
  return date.Year * 12 + date.Month - 1;
}
function displayDay(day?: number) {
  if (day === undefined) return "";
  const d = DateTime.fromUnixTimestamp(day * seconds).ToUniversalTime();
  return string.format("%02d/%02d/%04d", d.Month, d.Day, d.Year);
}

function parseDay(text: string) {
  let [y, m, d] = text.match("^(%d%d%d%d)%-(%d%d)%-(%d%d)$");
  if (!y) [m, d, y] = text.match("^(%d%d?)/(%d%d?)/(%d%d%d%d)$");
  if (!y) return;
  const year = tonumber(y)!,
    month = tonumber(m)!,
    day = tonumber(d)!;
  // Leave room on both sides for adjacent months in the six-week grid.
  if (year < 1401 || year > 9998 || month < 1 || month > 12 || day < 1) return;
  const index = year * 12 + month - 1;
  const result = firstDay(index) + day - 1;
  return result < firstDay(index + 1) ? result : undefined;
}

function displayTime(text: string) {
  const [h, m, s, suffix] = text
    .upper()
    .match("^(%d%d?):(%d%d):(%d%d)%s*([AP]?M?)$");
  if (!h || !typeIs(suffix, "string")) return;
  const hour = tonumber(h)!,
    minute = tonumber(m)!,
    second = tonumber(s)!;
  if (minute > 59 || second > 59) return;
  if (
    suffix === ""
      ? hour > 23
      : (suffix !== "AM" && suffix !== "PM") || hour < 1 || hour > 12
  )
    return;
  return string.format(
    "%02d:%02d:%02d %s",
    ((hour + 11) % 12) + 1,
    minute,
    second,
    suffix === "" ? (hour < 12 ? "AM" : "PM") : suffix,
  );
}

function CalendarInput({
  fluid,
  field,
  render,
  selected,
  onDayChange,
}: {
  fluid?: boolean;
  field: CalendarField;
  render: (index: number) => React.ReactNode;
  selected?: number;
  onDayChange: (day?: number) => void;
}) {
  const date = field.type === "date";
  const [time, setTime] = React.useState(() =>
    date ? "" : displayTime(field.initial)!,
  );
  const text = date ? displayDay(selected) : time;
  function change(input: string) {
    if (date) {
      const day = parseDay(input);
      if (input === "" || day !== undefined) onDayChange(day);
    } else {
      const value = displayTime(input);
      if (input === "" || value !== undefined) setTime(value ?? "");
    }
  }
  return (
    <frame
      key="CalendarField"
      BackgroundTransparency={1}
      Position={UDim2.fromOffset(field.x, field.y)}
      Size={
        fluid
          ? new UDim2(1, 0, 0, field.height)
          : UDim2.fromOffset(field.width, field.height - field.y)
      }
    >
      <FieldScope
        plan="plain"
        height={field.height - field.y}
        render={render}
        controlled={{
          text,
          change,
          blur: (box) => {
            box.Text = text;
          },
        }}
      />
    </frame>
  );
}

function resolveDate(today: number, expr: DateExpr) {
  const current = monthOf(today);
  const target = current + expr.months;
  const year = target - (target % 12);
  if (expr.edge === "startOfYear") return firstDay(year);
  if (expr.edge === "endOfYear") return firstDay(year + 12) - 1;
  if (expr.edge === "startOfMonth") return firstDay(target);
  if (expr.edge === "endOfMonth") return firstDay(target + 1) - 1;
  if (expr.months === 0) return today + expr.days;
  return math.min(
    firstDay(target) + today - firstDay(current),
    firstDay(target + 1) - 1,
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
  if (plan.pricing) return day < today || day >= today + plan.pricing.days;
  const rule = plan.excluded;
  if (rule?.beforeToday) return day < today;
  if (rule?.afterToday) return day > today;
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
  if (plan.excluded && !plan.excluded.afterToday) {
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
  disabled,
  name,
  arrow,
  position,
  go,
}: {
  name: string;
  arrow: Arrow;
  disabled?: boolean;
  position?: number[];
  go: () => void;
}) {
  const s = arrow.button;
  const { over, change } = useHover();
  return (
    <textbutton
      key={name}
      {...colors(s, over)}
      Interactable={!disabled}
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
function ResetButton({
  disabled = false,
  s,
  go,
  name = "Reset",
}: {
  disabled?: boolean;
  s: Rule;
  go: () => void;
  name?: string;
}) {
  const { over, change } = useHover();
  return (
    <textbutton
      key={name}
      Interactable={!disabled}
      {...colors(s, over)}
      {...label(s, over)}
      TextXAlignment={
        s.leading !== undefined
          ? Enum.TextXAlignment.Left
          : Enum.TextXAlignment.Center
      }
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
// A week with no in-month buttons collapses to the captured empty row height.
function pageGeometry(g: Layout, month: number) {
  if (g.emptyWeek === undefined) return g;
  const monthHeight = (n: number) => {
    const first = firstDay(n);
    const weeks = math.ceil((weekday(first) + firstDay(n + 1) - first) / 7);
    return g.first[1] + weeks * g.dy + (6 - weeks) * g.emptyWeek!;
  };
  const a = monthHeight(month),
    b = monthHeight(month + 1);
  if (g.monthGap !== undefined) {
    const y = a + g.monthGap;
    return {
      ...g,
      origins: [g.origins[0], [g.origins[1][0], y]],
      height: y + b,
    };
  }
  const height = math.max(a, b);
  const divider = g.divider!;
  const [x, y, w, h] = divider.box;
  return {
    ...g,
    height,
    divider: { ...divider, box: [x, y, w, h + height - g.height] },
  };
}
const Day = React.memo(function ({
  pricing,
  amount,
  priceRule,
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
  pricing?: PricePlan;
  amount?: number;
  priceRule?: Rule;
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
      Text={priceRule ? "" : tostring(value)}
      AutoButtonColor={false}
      Interactable={!disabled}
      Size={s.size}
      Position={s.pos.add(UDim2.fromOffset(x, y))}
      Change={change}
      Event={{ Activated: () => pick(day) }}
    >
      <Decor s={s} />
      {priceRule && pricing ? (
        <>
          <textlabel
            key="Day"
            {...label(s, over)}
            BackgroundTransparency={1}
            Text={tostring(value)}
            Size={new UDim2(1, 0, 0, pricing.height)}
            Position={UDim2.fromOffset(0, pricing.top)}
            TextXAlignment={Enum.TextXAlignment.Center}
          />
          <textlabel
            key="Price"
            {...label(priceRule)}
            BackgroundTransparency={1}
            Text={pricing.prefix + tostring(amount)}
            Size={priceRule.size}
            Position={priceRule.pos}
            TextXAlignment={Enum.TextXAlignment.Center}
          />
        </>
      ) : undefined}
      {current && !marker.hideToday && (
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
          Size={UDim2.fromOffset(marker.strikeWidths![value - 1], 1)}
        />
      )}
    </textbutton>
  );
});
function pickerDate(day: number, format: PickerLayout["format"]) {
  const date = DateTime.fromUnixTimestamp(day * seconds);
  const { Day, Year } = date.ToUniversalTime();
  if (format === "LLL dd, y")
    return date.FormatUniversalTime("MMM DD, YYYY", "en-us");
  const digit = Day % 10;
  const suffix =
    Day >= 11 && Day <= 13
      ? "th"
      : digit === 1
        ? "st"
        : digit === 2
          ? "nd"
          : digit === 3
            ? "rd"
            : "th";
  return (
    date.FormatUniversalTime("MMMM", "en-us") + " " + Day + suffix + ", " + Year
  );
}
function SelectedDates({
  selection,
  badges,
  s,
  left,
}: {
  selection: number[];
  badges: NonNullable<PickerLayout["badges"]>;
  s: Rule;
  left: number;
}) {
  const { widths, limit, gap, right } = badges;
  const count = selection.size() - limit;
  function badge(index: number, text: string, width: number) {
    return (
      <textlabel
        key={"Badge" + index}
        LayoutOrder={index}
        {...colors(s)}
        {...label(s)}
        Text={text}
        Size={UDim2.fromOffset(width, s.size.Y.Offset)}
      >
        <Decor s={s} />
      </textlabel>
    );
  }
  const items: React.Element[] = [];
  for (let i = 0; i < math.min(selection.size(), limit); i++) {
    const day = selection[i];
    const date = DateTime.fromUnixTimestamp(day * seconds);
    const { Month, Day } = date.ToUniversalTime();
    items.push(
      badge(
        i,
        date.FormatUniversalTime("MMM", "en-us") + " " + Day,
        widths[(Month - 1) * 31 + Day - 1],
      ),
    );
  }
  if (count > 0) {
    // Extrapolate beyond the measured +1 through +99 from glyph advances.
    const width =
      widths[372 + count - 1] ??
      widths[372 + 98] +
        (tostring(count).size() - 2) * (widths[372 + 98] - widths[372 + 8]);
    items.push(badge(limit, "+" + count, width));
  }
  return (
    <frame
      key="Dates"
      BackgroundTransparency={1}
      Size={new UDim2(1, -left - right, 1, 0)}
      Position={UDim2.fromOffset(left, 0)}
    >
      <uilistlayout
        FillDirection={Enum.FillDirection.Horizontal}
        VerticalAlignment={Enum.VerticalAlignment.Center}
        SortOrder={Enum.SortOrder.LayoutOrder}
        Padding={new UDim(0, gap)}
        Wraps
      />
      {items}
    </frame>
  );
}

function PickerTrigger({
  picker,
  layout,
  selection,
  order,
  activate,
  open,
}: {
  picker: PickerRules;
  layout: PickerLayout;
  selection: number[];
  order?: number;
  activate: (anchor: TextButton) => void;
  open: boolean;
}) {
  const { over, change } = useHover();
  const s = open ? picker.open : picker.trigger;
  const text = selection.isEmpty() ? picker.placeholder : picker.value;
  const iconOnly = !picker.placeholder;
  const [contentSize, resize] = React.useBinding(s.size);
  const intrinsic = layout.fixed !== undefined;
  const grow = intrinsic && !selection.isEmpty();
  return (
    <textbutton
      key="DateTrigger"
      LayoutOrder={order}
      {...colors(s, open ? undefined : over)}
      Text=""
      AutoButtonColor={false}
      Size={
        grow
          ? contentSize
          : iconOnly || intrinsic
            ? s.size
            : new UDim2(1, 0, 0, s.size.Y.Offset)
      }
      Position={
        iconOnly
          ? s.pos
          : layout.top !== undefined
            ? UDim2.fromOffset(0, layout.top)
            : undefined
      }
      ZIndex={iconOnly ? 2 : undefined}
      Change={change}
      Event={{ Activated: activate }}
    >
      <Decor s={s} />
      <Glyph s={picker.icon} />
      {text &&
        (layout.badges && !selection.isEmpty() ? (
          <SelectedDates
            selection={selection}
            badges={layout.badges}
            s={text}
            left={picker.placeholder!.pos.X.Offset}
          />
        ) : (
          <textlabel
            key="Value"
            {...colors(text)}
            {...label(text)}
            Text={
              selection.isEmpty()
                ? text.text
                : selection
                    .map((day) => pickerDate(day, layout.format))
                    .join(" - ")
            }
            Position={text.pos}
            Size={grow ? UDim2.fromOffset(0, text.size.Y.Offset) : text.size}
            AutomaticSize={
              grow ? Enum.AutomaticSize.X : Enum.AutomaticSize.None
            }
            Change={
              grow
                ? {
                    AbsoluteSize: (box) =>
                      resize(
                        UDim2.fromOffset(
                          box.AbsoluteSize.X + layout.fixed!,
                          s.size.Y.Offset,
                        ),
                      ),
                  }
                : undefined
            }
            TextXAlignment={Enum.TextXAlignment.Left}
          >
            <Decor s={text} />
          </textlabel>
        ))}
    </textbutton>
  );
}

type AppointmentRules = {
  viewport: Rule;
  heading: Rule;
  slots: Rule[];
  selected: Rule;
};

function AppointmentSlots({
  rules,
  disabled,
}: {
  rules: AppointmentRules;
  disabled: boolean[];
}) {
  const [choice, setChoice] = React.useState<number>();
  return (
    <>
      {rules.slots.map((s, i) => (
        <ResetButton
          key={s.text}
          name={s.text}
          disabled={disabled[i]}
          s={
            choice === i
              ? { ...rules.selected, pos: s.pos, size: s.size, text: s.text }
              : s
          }
          go={() => setChoice(choice === i ? undefined : i)}
        />
      ))}
    </>
  );
}

function Appointments({
  day,
  layout,
  rules,
}: {
  day: number;
  layout: NonNullable<CalendarPlan["appointments"]>;
  rules: AppointmentRules;
}) {
  const date = DateTime.fromUnixTimestamp(day * seconds);
  const heading = rules.heading;
  const [x, y, w, h] = layout.divider.box;
  return (
    <>
      <frame
        key="AppointmentDivider"
        {...rgba(layout.divider.color)}
        Position={UDim2.fromOffset(x, y)}
        Size={UDim2.fromOffset(w, h)}
      />
      <ScrollBox name="Appointments" s={rules.viewport}>
        <textlabel
          key="AppointmentHeading"
          {...colors(heading)}
          {...label(heading)}
          Position={heading.pos}
          Size={heading.size}
          TextXAlignment={Enum.TextXAlignment.Left}
          Text={
            date.FormatUniversalTime("dddd", "en-us") +
            ", " +
            date.ToUniversalTime().Day
          }
        >
          <Decor s={heading} />
        </textlabel>
        <AppointmentSlots key={day} rules={rules} disabled={layout.disabled} />
      </ScrollBox>
    </>
  );
}

export function DateGrid({
  priceRules,
  appointments,
  timeRules,
  caption,
  picker,
  onSelect,
  order,
  plan,
  days,
  weekdays,
  title,
  arrows,
  reset,
  presets,
  renderField,
  week,
}: {
  priceRules?: PriceRules;
  appointments?: AppointmentRules;
  timeRules?: CalendarTimeRules;
  caption?: CaptionRules;
  picker?: PickerRules;
  onSelect?: (d: DateTime) => void;
  order?: number;
  plan: CalendarPlan;
  days: Rule[];
  weekdays: Rule[];
  title: Rule;
  arrows: Arrow[];
  reset?: Rule;
  presets?: Rule[];
  renderField?: (index: number) => React.ReactNode;
  week?: Rule;
}) {
  const below = React.useContext(BelowMd);
  const layoutGrid = (below ? plan.medium : undefined) ?? plan.geometry;
  const fixed = React.useContext(CalendarToday);
  const today = React.useMemo(() => {
    const d = fixed ? fixed.ToUniversalTime() : DateTime.now().ToLocalTime();
    return (
      DateTime.fromUniversalTime(d.Year, d.Month, d.Day).UnixTimestamp / seconds
    );
  }, [fixed]);
  const panel = plan.panel;
  const lastMonth =
    plan.caption?.end ??
    (plan.caption?.throughDecember
      ? math.floor(monthOf(today) / 12) * 12 + 11
      : monthOf(today));
  const [lineX, lineY, lineW, lineH] = panel?.divider.box ?? [];
  const [month, navigate] = React.useState(() =>
    plan.caption
      ? math.clamp(monthOf(today), plan.caption.start, lastMonth)
      : monthOf(today + (plan.startOffset ?? 0)),
  );
  const g = pageGeometry(layoutGrid, month);
  const pricing = plan.pricing;
  const random = React.useContext(CalendarRandom);
  const prices = React.useMemo(() => {
    if (!pricing) return undefined;
    const values: number[] = [];
    for (let i = 0; i < pricing.days; i++)
      values.push(
        pricing.min + math.floor(random() * (pricing.max - pricing.min + 1)),
      );
    return values;
  }, [random, pricing?.days, pricing?.min, pricing?.max]);
  const [selection, update] = React.useState(() =>
    plan.initial.map((i) => today + i),
  );
  const clock = React.useRef(plan.time?.initial);
  const datetime = React.useCallback((day: number) => {
    const time = clock.current;
    const offset = time
      ? tonumber(time.sub(1, 2))! * 3600 + tonumber(time.sub(4, 5))! * 60
      : 0;
    return DateTime.fromUnixTimestamp(day * seconds + offset);
  }, []);
  const [anchor, setAnchor] = React.useState<TextButton>();
  const dismiss = React.useCallback(() => setAnchor(undefined), []);
  const pick = React.useCallback(
    (day: number) => {
      if (blocked(plan, today, day)) return;
      if (plan.field || plan.time) navigate(monthOf(day));
      update((old) => {
        const picked = choose(plan, today, old, day);
        return (plan.appointments || (panel && !plan.picker)) &&
          picked.isEmpty()
          ? old
          : picked;
      });
      if (plan.picker?.closeOnSelect) dismiss();
      onSelect?.(datetime(day));
    },
    [plan, today, onSelect, panel, dismiss, datetime],
  );
  const count = g.origins.size();
  const layout = plan.picker;
  const input = plan.field && renderField && (
    <CalendarInput
      fluid={!!picker}
      field={plan.field}
      render={renderField}
      selected={selection[0]}
      onDayChange={(day) => {
        if (day === selection[0]) return;
        update(day === undefined ? [] : [day]);
        if (day !== undefined) {
          navigate(monthOf(day));
          onSelect?.(DateTime.fromUnixTimestamp(day * seconds));
        }
      }}
    />
  );
  const field = picker ? undefined : plan.field;
  const grid = () => (
    <frame
      key="Calendar"
      Position={layout ? UDim2.fromOffset(layout.x, layout.y) : undefined}
      LayoutOrder={order}
      Size={UDim2.fromOffset(
        plan.appointments?.width ??
          plan.time?.width ??
          field?.width ??
          panel?.width ??
          g.width,
        plan.appointments?.height ??
          plan.time?.height ??
          field?.height ??
          panel?.height ??
          (reset ? reset.pos.Y.Offset + reset.size.Y.Offset : g.height),
      )}
      BackgroundTransparency={1}
    >
      {picker ? undefined : input}
      {plan.appointments && appointments ? (
        <Appointments
          layout={plan.appointments}
          day={selection[0]}
          rules={appointments}
        />
      ) : undefined}
      {plan.time && timeRules ? (
        <CalendarTime
          plan={plan.time}
          rules={timeRules}
          hasDate={selection[0] !== undefined}
          commit={(time) => {
            if (clock.current === time) return;
            clock.current = time;
            if (selection[0] !== undefined) onSelect?.(datetime(selection[0]));
          }}
        />
      ) : undefined}
      {panel && (
        <frame
          key="Divider"
          {...rgba(panel.divider.color)}
          Position={UDim2.fromOffset(lineX, lineY)}
          Size={UDim2.fromOffset(lineW, lineH)}
        />
      )}
      {panel &&
        presets?.map((s, i) => (
          <ResetButton
            key={"Preset" + i}
            name={"Preset" + i}
            s={s}
            go={() => {
              const dates = panel.choices[i].map((expr) =>
                resolveDate(today, expr),
              );
              navigate(monthOf(dates[dates.size() - 1]));
              update(dates);
              onSelect?.(
                DateTime.fromUnixTimestamp(dates[dates.size() - 1] * seconds),
              );
            }}
          />
        ))}
      {reset && (
        <ResetButton
          s={reset}
          go={() => {
            navigate(monthOf(today));
            if (plan.selectsToday) update([today]);
          }}
        />
      )}
      {arrows[0] ? (
        <ArrowButton
          name="Previous"
          disabled={plan.caption !== undefined && month <= plan.caption.start}
          arrow={arrows[0]}
          position={
            panel
              ? [
                  panel.x + arrows[0].button.pos.X.Offset,
                  panel.y + arrows[0].button.pos.Y.Offset,
                ]
              : g.arrows?.[0]
          }
          go={() => navigate(month - count)}
        />
      ) : undefined}
      {arrows[1] ? (
        <ArrowButton
          name="Next"
          disabled={plan.caption !== undefined && month >= lastMonth}
          arrow={arrows[1]}
          position={
            panel
              ? [
                  panel.x + arrows[1].button.pos.X.Offset,
                  panel.y + arrows[1].button.pos.Y.Offset,
                ]
              : g.arrows?.[1]
          }
          go={() => navigate(month + count)}
        />
      ) : undefined}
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
          const amount = state === 6 ? undefined : prices?.[day - today];
          const priceRule =
            amount !== undefined && priceRules && pricing
              ? amount < pricing.threshold
                ? state === 1
                  ? priceRules.lowSelected
                  : priceRules.low
                : state === 1
                  ? priceRules.normalSelected
                  : priceRules.normal
              : undefined;
          cells.push(
            <Day
              key={name}
              name={name}
              s={days[index]}
              x={g.first[0] + (i % 7) * g.dx}
              y={g.first[1] + row * g.dy}
              value={value}
              day={day}
              pricing={pricing}
              amount={amount}
              priceRule={priceRule}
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
            Position={UDim2.fromOffset(
              x + (panel?.x ?? 0),
              y + (panel?.y ?? 0),
            )}
            Size={UDim2.fromOffset(
              g.dx * (week ? 8 : 7),
              g.first[1] + 6 * g.dy,
            )}
            BackgroundTransparency={1}
          >
            {caption && plan.caption ? (
              <CalendarCaption
                rules={caption}
                plan={plan.caption}
                month={month}
                lastMonth={lastMonth}
                navigate={navigate}
              />
            ) : (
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
            )}
            {weekdays.map((s, i) => (
              <Region key={"Header" + i} name={"Header" + i} s={s} />
            ))}
            {cells}
          </frame>
        );
      })}
    </frame>
  );
  if (!picker || !layout) return grid();
  function activate(button: TextButton) {
    if (!layout!.controlled)
      navigate(monthOf((layout!.badges ? undefined : selection[0]) ?? today));
    setAnchor(button);
  }
  const trigger = (
    <PickerTrigger
      picker={picker}
      layout={layout}
      selection={selection}
      order={order}
      open={anchor !== undefined}
      activate={activate}
    />
  );
  return (
    <>
      {picker.heading ? (
        <frame
          key="LabeledDate"
          LayoutOrder={order}
          Size={new UDim2(1, 0, 0, layout.top! + picker.trigger.size.Y.Offset)}
          BackgroundTransparency={1}
        >
          <Region name="FieldLabel" s={picker.heading}>
            <textbutton
              key="LabelHit"
              Text=""
              BackgroundTransparency={1}
              Size={UDim2.fromScale(1, 1)}
              Event={{
                Activated: (button) => {
                  const trigger =
                    button.Parent?.Parent?.FindFirstChild("DateTrigger");
                  if (trigger?.IsA("TextButton")) activate(trigger);
                },
              }}
            />
          </Region>
          {trigger}
        </frame>
      ) : plan.field ? (
        <frame
          key="DateField"
          LayoutOrder={order}
          Size={new UDim2(1, 0, 0, plan.field.height)}
          BackgroundTransparency={1}
        >
          {input}
          {trigger}
        </frame>
      ) : (
        trigger
      )}
      {anchor && (
        <AnchoredSurface
          name="DatePickerPopup"
          align={layout.align}
          alignOffset={layout.alignOffset}
          gap={layout.gap}
          anchor={anchor}
          height={picker.surface.size.Y.Offset}
          surface={picker.surface}
          scroll
          dismiss={dismiss}
        >
          {grid()}
        </AnchoredSurface>
      )}
    </>
  );
}
