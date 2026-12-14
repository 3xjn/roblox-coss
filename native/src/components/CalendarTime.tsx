import React from "@rbxts/react";
import { Completion } from "./Completion";
import { Glyph, Rule } from "./Selection";

export interface CalendarTimePlan {
  width: number;
  height: number;
  initial: string;
  matches: Record<string, string[]>;
  gap: number;
  cap: number;
  gutter: number;
  pad: number;
  inset: number;
}
export type CalendarTimeRules = Record<
  | "normal"
  | "focus"
  | "label"
  | "field"
  | "addon"
  | "icon"
  | "panel"
  | "row"
  | "line",
  Rule
>;

// The upstream editor keeps an unpadded hour until the fourth digit or blur.
function readTime(input: string) {
  const [digits] = input.gsub("%D", "");
  const n = digits.size();
  if (n === 0 || n > 4) return undefined;
  const hour = tonumber(n <= 2 ? digits : digits.sub(1, n - 2))!;
  const minute = n <= 2 ? 0 : tonumber(digits.sub(-2))!;
  if (hour > 23 || minute > 59) return undefined;
  return string.format("%02d:%02d", hour, minute);
}

export function CalendarTime({
  plan,
  rules: r,
  hasDate,
  commit,
}: {
  plan: CalendarTimePlan;
  rules: CalendarTimeRules;
  hasDate: boolean;
  commit: (time: string) => void;
}) {
  const saved = React.useRef(plan.initial);
  function accept(time: string) {
    saved.current = time;
    commit(time);
  }
  function formatInput(input: string) {
    const [raw] = input.gsub("%D", "");
    const digits = raw.sub(1, 4);
    const parsed = readTime(digits);
    if (!parsed || digits.size() < 3) return digits;
    if (digits.size() === 3) return parsed.sub(2);
    accept(parsed);
    return parsed;
  }
  return (
    <Completion
      spec={{
        ...plan,
        auto: true,
        disabled: false,
        focusOpen: true,
        selectOnFocus: true,
      }}
      normal={r.normal}
      focus={r.focus}
      label={r.label}
      field={r.field}
      addon={{ s: r.addon, icon: () => <Glyph s={r.icon} /> }}
      panel={r.panel}
      groups={[{ rows: [{ s: r.row, lines: [r.line] }] }]}
      formatInput={formatInput}
      onPick={accept}
      normalizeInput={(text) => {
        const parsed = readTime(text);
        if (parsed) accept(parsed);
        return parsed ?? (hasDate ? saved.current : text);
      }}
    />
  );
}
