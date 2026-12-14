import React from "@rbxts/react";
import { AnchoredSurface } from "./AnchoredSurface";
import { Region, Rule, Decor, label } from "./Selection";
import { FieldScope, Editor } from "./Editor";
import { full } from "./shared";
import { Day, days } from "./generated/schedule";

type Time = {
  kind: "time";
  options: string[];
  value: string;
  apply: (time: string) => void;
};
type Copy = { kind: "copy"; source: Day; apply: (targets: Day[]) => void };
export type Request = { anchor: TextButton } & (Time | Copy);
export type PopupRules = Record<
  | "time"
  | "header"
  | "search"
  | "glass"
  | "editor"
  | "thumb"
  | "viewport"
  | "list"
  | "item"
  | "value"
  | "mark"
  | "hot"
  | "empty"
  | "copy"
  | "caption"
  | "applyDisabled"
  | "target"
  | "second"
  | "off"
  | "day"
  | "on"
  | "tick"
  | "apply",
  Rule
> & { timeGap: number; copyGap: number };

interface Props {
  request: Request;
  p: PopupRules;
  dismiss: () => void;
}

function Surface({
  request,
  p,
  dismiss,
  height,
  children,
}: React.PropsWithChildren<Props & { height: number }>) {
  const copy = request.kind === "copy";
  return (
    <AnchoredSurface
      name="SchedulePopup"
      anchor={request.anchor}
      align={copy ? "end" : "start"}
      surface={p[request.kind]}
      gap={copy ? p.copyGap : p.timeGap}
      height={height}
      dismiss={dismiss}
    >
      {children}
    </AnchoredSurface>
  );
}

function CopyDays({ p, request, dismiss }: Props & { request: Copy }) {
  const [targets, setTargets] = React.useState<Day[]>([]);
  const stride = p.second.pos.Y.Offset - p.target.pos.Y.Offset;
  const button = targets.isEmpty() ? p.applyDisabled : p.apply;
  const width = p.caption.size.X.Offset;
  return (
    <Surface
      p={p}
      request={request}
      dismiss={dismiss}
      height={p.copy.size.Y.Offset}
    >
      <Region name="Caption" s={p.caption} />
      <frame
        key="Targets"
        BackgroundTransparency={1}
        Position={p.target.pos}
        Size={UDim2.fromOffset(width, stride * (days.size() - 1))}
      >
        {days
          .filter((day) => day !== request.source)
          .map((day, i) => {
            const checked = targets.includes(day);
            return (
              <textbutton
                key={day}
                Text=""
                BackgroundTransparency={1}
                Position={UDim2.fromOffset(0, i * stride)}
                Size={UDim2.fromOffset(width, p.target.size.Y.Offset)}
                Event={{
                  Activated: () =>
                    setTargets((old) =>
                      old.includes(day)
                        ? old.filter((d) => d !== day)
                        : [...old, day],
                    ),
                }}
              >
                <Region name="Check" s={checked ? p.on : p.off}>
                  {checked && <Region name="Tick" s={p.tick} />}
                </Region>
                <Region
                  name="Day"
                  s={{
                    ...p.day,
                    text: day,
                    size: new UDim2(
                      1,
                      -p.day.pos.X.Offset,
                      0,
                      p.day.size.Y.Offset,
                    ),
                  }}
                />
              </textbutton>
            );
          })}
      </frame>
      <Region name="Apply" s={button}>
        <textbutton
          key="Confirm"
          Text=""
          Interactable={!targets.isEmpty()}
          BackgroundTransparency={1}
          Size={full}
          Event={{
            Activated: () => {
              if (!targets.isEmpty()) {
                request.apply(targets);
                dismiss();
              }
            },
          }}
        />
      </Region>
    </Surface>
  );
}

function Times({ p, request, dismiss }: Props & { request: Time }) {
  const [query, setQuery] = React.useState("");
  const options = React.useMemo(() => {
    const needle = query.lower();
    return needle === ""
      ? request.options
      : request.options.filter(
          (time) => time.lower().find(needle, 1, true)[0] !== undefined,
        );
  }, [request, query]);
  const stride = p.item.size.Y.Offset;
  const padding = p.item.pos.Y.Offset;
  const canvas = options.size() * stride + padding * 2;
  const empty = options.isEmpty();
  const height = empty
    ? p.empty.size.Y.Offset
    : math.min(canvas, p.viewport.size.Y.Offset);
  const total = p.time.size.Y.Offset - p.viewport.size.Y.Offset + height;
  const scroll = React.useRef<ScrollingFrame>();
  const [top, setTop] = React.useState(0);
  const [scrollFade, setScrollFade] = React.useBinding(1);
  const [highlight, setHighlight] = React.useBinding(-1);
  function choose(i: number) {
    const value = options[i];
    if (value !== undefined) {
      request.apply(value);
      dismiss();
    }
  }
  React.useLayoutEffect(() => {
    const index = query === "" ? options.indexOf(request.value) : 0;
    setHighlight(index);
    if (scroll.current)
      scroll.current.CanvasPosition = new Vector2(
        0,
        math.max(0, padding + (index + 1) * stride - height),
      );
  }, [options, height, query, request]);
  React.useEffect(() => {
    const listener = game
      .GetService("UserInputService")
      .InputBegan.Connect((input) => {
        if (empty) return;
        const key = input.KeyCode;
        if (key === Enum.KeyCode.Return || key === Enum.KeyCode.KeypadEnter)
          choose(highlight.getValue());
        if (key !== Enum.KeyCode.Up && key !== Enum.KeyCode.Down) return;
        const i =
          (highlight.getValue() + (key === Enum.KeyCode.Up ? -1 : 1)) %
          options.size();
        setHighlight(i);
        const view = scroll.current;
        if (view)
          view.CanvasPosition = new Vector2(
            0,
            math.clamp(
              view.CanvasPosition.Y,
              math.max(0, (i + 1) * stride + padding - height),
              i * stride + padding,
            ),
          );
      });
    return () => listener.Disconnect();
  }, [options, highlight, height, request]);
  const rows = new Array<React.ReactElement>();
  for (
    let i = math.max(0, top - 2);
    i < math.min(options.size(), top + math.ceil(height / stride) + 3);
    i++
  ) {
    const time = options[i];
    const index = i;
    rows.push(
      <textbutton
        key={time}
        Text=""
        AutoButtonColor={false}
        BorderSizePixel={0}
        BackgroundColor3={highlight.map((n) =>
          n === index ? p.hot.base.bg : p.item.base.bg,
        )}
        BackgroundTransparency={highlight.map((n) =>
          n === index ? p.hot.base.bt : p.item.base.bt,
        )}
        Position={p.item.pos.add(UDim2.fromOffset(0, i * stride))}
        Size={p.item.size}
        Event={{
          MouseEnter: () => setHighlight(index),
          Activated: () => choose(index),
        }}
      >
        <Decor s={p.item} />
        {time === request.value && <Region name="Selected" s={p.mark} />}
        <textlabel
          key="Time"
          {...label(p.value)}
          Text={time}
          BackgroundTransparency={1}
          Position={p.value.pos}
          Size={new UDim2(1, -p.value.pos.X.Offset, 0, p.value.size.Y.Offset)}
          TextXAlignment={Enum.TextXAlignment.Left}
        >
          <Decor s={p.value} />
        </textlabel>
      </textbutton>,
    );
  }
  return (
    <Surface p={p} request={request} dismiss={dismiss} height={total}>
      <Region name="Header" s={p.header} />
      <Region name="Search" s={p.search} />
      <Region name="Glass" s={p.glass} />
      <FieldScope
        plan="plain"
        initialFocus={0}
        height={p.header.size.Y.Offset}
        controlled={{ text: query, change: setQuery, blur: () => {} }}
        render={() => <Editor name="Input" index={0} s={p.editor} />}
      />
      {empty && <Region name="Empty" s={p.empty} />}
      <scrollingframe
        key="Options"
        ref={scroll}
        Visible={!empty}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={p.viewport.pos}
        Size={UDim2.fromOffset(p.viewport.size.X.Offset, height)}
        ScrollingDirection={Enum.ScrollingDirection.Y}
        CanvasSize={UDim2.fromOffset(0, canvas)}
        ScrollBarThickness={p.thumb.size.X.Offset}
        ScrollBarImageColor3={p.thumb.base.bg}
        ScrollBarImageTransparency={scrollFade}
        Event={{
          MouseEnter: () => setScrollFade(p.thumb.base.bt),
          MouseLeave: () => setScrollFade(1),
        }}
        Change={{
          CanvasPosition: (n) =>
            setTop(math.floor(n.CanvasPosition.Y / stride)),
        }}
      >
        {rows}
      </scrollingframe>
    </Surface>
  );
}
export function SchedulePopup({ request, p, dismiss }: Props) {
  return request.kind === "copy" ? (
    <CopyDays request={request} p={p} dismiss={dismiss} />
  ) : (
    <Times request={request} p={p} dismiss={dismiss} />
  );
}
