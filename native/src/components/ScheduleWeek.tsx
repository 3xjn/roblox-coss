import React from "@rbxts/react";
import { PopupRules, Request, SchedulePopup } from "./SchedulePopup";
import { Region, Rule } from "./Selection";
import {
  Day,
  TimeRange,
  days,
  defaultAvailability,
  scheduleActions,
  addDisabled,
  startTimeOptions,
  endTimes,
} from "./generated/schedule";

type Pick = "start" | "finish";
type Action = Pick | "remove";
type Activate = (action: Action, node: TextButton) => void;
export interface WeekProps {
  order?: number;
}
type Week = WeekProps & {
  popup: PopupRules;
  rows: Rule[][];
  tracks: Rule[][];
  buttons: Rule[][];
  column: Rule;
  blank: Rule;
  second: Rule;
  unavailable: Rule;
  renderRange: (range: TimeRange, activate: Activate) => React.ReactNode;
};

export function ScheduleHit({
  name,
  run,
  disabled,
}: {
  name: string;
  run: (node: TextButton) => void;
  disabled?: boolean;
}) {
  return (
    <textbutton
      key={name}
      Size={UDim2.fromScale(1, 1)}
      Text=""
      BackgroundTransparency={1}
      AutoButtonColor={false}
      Interactable={!disabled}
      ZIndex={5}
      Event={{ Activated: run }}
    />
  );
}

// Initial rows can have zero, one or multiple ranges. Preserve each row's
// captured first/last padding and reflow by the measured range stride.
export function ScheduleWeek({
  rows,
  tracks,
  buttons,
  column,
  blank,
  second,
  unavailable,
  renderRange,
  order,
  popup,
}: Week) {
  const [request, open] = React.useState<Request>();
  const dismiss = React.useCallback(() => open(undefined), []);
  function pickTime(
    anchor: TextButton,
    options: string[],
    value: string,
    apply: (choice: string) => void,
  ) {
    open({ kind: "time", anchor, options, value, apply });
  }
  function copyTimes(
    anchor: TextButton,
    source: Day,
    apply: (targets: Day[]) => void,
  ) {
    open({ kind: "copy", anchor, source, apply });
  }
  const [state, setState] = React.useState(defaultAvailability);
  const actions = scheduleActions(state, setState);
  const stride = second.pos.Y.Offset;
  let height = 0;
  const content = days.map((day, index) => {
    const ranges = state[day];
    const empty = ranges.isEmpty();
    const [row, head, caption, body] = rows[index];
    const extra =
      (math.max(1, ranges.size()) -
        math.max(1, defaultAvailability[day].size())) *
      stride;
    const top = height;
    height += row.size.Y.Offset + extra;
    const [track, thumb] = tracks[empty ? 1 : 0];
    const [actionsBox, add, plus, copy, duplicate] = buttons[empty ? 1 : 0];
    const disabled = addDisabled(ranges);
    const stack = empty ? blank : column;
    return (
      <Region
        key={day}
        name={day}
        s={{
          ...row,
          pos: UDim2.fromOffset(0, top),
          size: row.size.add(UDim2.fromOffset(0, extra)),
        }}
      >
        <Region s={head} name="Label">
          <Region s={track} name="Switch">
            <Region s={thumb} name="Thumb" />
          </Region>
          <Region s={caption} name="Day" />
          <ScheduleHit
            name="Toggle"
            run={() => actions.toggleDay(day, empty)}
          />
        </Region>
        <Region
          s={{ ...body, size: body.size.add(UDim2.fromOffset(0, extra)) }}
          name="Body"
        >
          <frame
            key={empty ? "Empty" : "Ranges"}
            Position={stack.pos}
            Size={new UDim2(stack.size.X, new UDim(1, 0))}
            BackgroundTransparency={1}
          >
            {empty ? (
              <Region name="Unavailable" s={unavailable} />
            ) : (
              ranges.map((range, i) => (
                <frame
                  key={"Range" + range.id}
                  Position={UDim2.fromOffset(0, i * stride)}
                  Size={new UDim2(1, 0, 0, second.size.Y.Offset)}
                  BackgroundTransparency={1}
                >
                  {renderRange(range, (action, node) => {
                    if (action === "remove") actions.removeRange(day, range.id);
                    else if (action === "start")
                      pickTime(node, startTimeOptions, range.start, (value) =>
                        actions.updateStart(day, range.id, value),
                      );
                    else
                      pickTime(node, endTimes(range), range.finish, (value) =>
                        actions.updateEnd(day, range.id, value),
                      );
                  })}
                </frame>
              ))
            )}
          </frame>
          <Region s={actionsBox} name="Actions">
            <Region s={add} name="AddButton">
              <Region s={plus} name="Plus" />
              <ScheduleHit
                name="Add"
                disabled={disabled}
                run={() => actions.addRange(day)}
              />
            </Region>
            <Region s={copy} name="CopyButton">
              <Region s={duplicate} name="Icon" />
              <ScheduleHit
                name="Copy"
                disabled={empty}
                run={(node) =>
                  copyTimes(node, day, (targets) =>
                    actions.copyTo(day, targets),
                  )
                }
              />
            </Region>
          </Region>
        </Region>
      </Region>
    );
  });
  return (
    <>
      <frame
        key="Week"
        LayoutOrder={order}
        BackgroundTransparency={1}
        Size={new UDim2(1, 0, 0, height)}
      >
        {content}
      </frame>
      {request && (
        <SchedulePopup request={request} p={popup} dismiss={dismiss} />
      )}
    </>
  );
}
