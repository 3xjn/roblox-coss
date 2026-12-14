import React from "@rbxts/react";
import { Decor, Hot, Rule, Submit, colors, label } from "./Selection";
import { center, fill, PageActive, useMotion } from "./shared";

interface Spec {
  min: number;
  max: number;
  step: number;
  initial: number[];
  disabled: boolean;
  vertical: boolean;
  collision: "push" | "none" | "swap";
  offset: number;
  counts?: number[];
}
interface Model extends Spec {
  values: React.Binding<number[]>;
  set: (values: number[]) => void;
}
const Ranges = React.createContext<Model[]>([]);
export function RangeScope({
  specs,
  children,
  width,
  height,
  order,
}: React.PropsWithChildren<{
  specs: Spec[];
  width?: UDim;
  height: number;
  order?: number;
}>) {
  const models = React.useMemo(
    () =>
      specs.map((spec) => {
        const [values, set] = React.createBinding(spec.initial);
        return { ...spec, values, set };
      }),
    [],
  );
  return (
    <Ranges.Provider value={models}>
      <frame
        LayoutOrder={order}
        BackgroundTransparency={1}
        Size={new UDim2(width ?? fill, new UDim(0, height))}
      >
        {children}
      </frame>
    </Ranges.Provider>
  );
}

// Return the physical thumb being dragged after crossing another thumb.
function change(m: Model, index: number, raw: number, lock = false) {
  const old = m.values.getValue();
  const updated = [...old];
  const value = math.clamp(
    m.min + math.round((raw - m.min) / m.step) * m.step,
    m.min,
    m.max,
  );
  if (m.disabled || old[index] === value) return index;
  if (lock || m.collision === "none")
    updated[index] = math.clamp(
      value,
      old[index - 1] ?? m.min,
      old[index + 1] ?? m.max,
    );
  else if (m.collision === "swap") {
    while (index > 0 && value < updated[index - 1]) {
      updated[index] = updated[index - 1];
      index--;
    }
    while (index + 1 < updated.size() && value > updated[index + 1]) {
      updated[index] = updated[index + 1];
      index++;
    }
    updated[index] = value;
  } else {
    updated[index] = value;
    for (let i = index - 1; i >= 0; i--)
      updated[i] = math.min(updated[i], value);
    for (let i = index + 1; i < updated.size(); i++)
      updated[i] = math.max(updated[i], value);
  }
  m.set(updated);
  return index;
}
const mid = new UDim(0.5, 0);
function position(m: Model, v: number, r: number) {
  const f = (v - m.min) / (m.max - m.min);
  return new UDim(f, r * (1 - 2 * f));
}
function Thumb({
  s,
  m,
  index,
  held,
  focused,
}: {
  s: Rule;
  m: Model;
  index: number;
  held: boolean;
  focused: boolean;
}) {
  const scale = useMotion(held ? (s.dragScale ?? 1) : 1, s);
  const ring = s.keyRing;
  return (
    <frame
      {...colors(s)}
      Size={s.size}
      AnchorPoint={center}
      ZIndex={held ? 4 : 3}
      Position={m.values.map((v) => {
        const p = position(m, v[index], s.size.Y.Offset / 2);
        return m.vertical ? new UDim2(mid, fill.sub(p)) : new UDim2(p, mid);
      })}
    >
      <uiscale Scale={scale} />
      <Decor s={s} />
      {focused && ring && (
        <uistroke
          Color={ring.color}
          Thickness={ring.width}
          Transparency={ring.fade}
          BorderStrokePosition={Enum.BorderStrokePosition.Outer}
        />
      )}
    </frame>
  );
}
export function RangeTrack({
  axis,
  control,
  rail,
  fill: indicator,
  thumb,
}: {
  axis: number;
  control: Rule;
  rail: Rule;
  fill: Rule;
  thumb: Rule;
}) {
  const m = React.useContext(Ranges)[axis];
  const page = React.useContext(PageActive);
  const vertical = m.vertical;
  const d = thumb.size.Y.Offset,
    r = d / 2;
  const thickness = vertical ? rail.size.X.Offset : rail.size.Y.Offset;
  const shift = (thickness - d) / 2;
  const [top, right, bottom, left] = rail.railInsets!;
  const [held, hold] = React.useState(-1);
  const [focused, focus] = React.useState(-1);
  const [keyboard, showRing] = React.useState(false);
  const cleanup = React.useRef<() => void>();
  React.useEffect(() => {
    if (!page) {
      hold(-1);
      focus(-1);
    }
    return () => cleanup.current?.();
  }, [page, m]);
  React.useEffect(() => {
    if (focused < 0 || !page || m.disabled) return;
    const actions = game.GetService("ContextActionService");
    const input = game.GetService("UserInputService");
    const key = Enum.KeyCode;
    const name = "Range" + game.GetService("HttpService").GenerateGUID(false);
    const outside = input.InputBegan.Connect((event) => {
      if (
        event.UserInputType === Enum.UserInputType.MouseButton1 ||
        event.UserInputType === Enum.UserInputType.Touch
      )
        focus(-1);
    });
    actions.BindActionAtPriority(
      name,
      (_, phase, e) => {
        if (
          input.GetFocusedTextBox() ||
          game.GetService("GuiService").MenuIsOpen
        )
          return Enum.ContextActionResult.Pass;
        if (phase === Enum.UserInputState.Begin) {
          const code = e.KeyCode;
          const big =
            code === key.PageUp ||
            code === key.PageDown ||
            input.IsKeyDown(key.LeftShift) ||
            input.IsKeyDown(key.RightShift);
          const delta =
            (big ? 10 : m.step) *
            (code === key.PageDown || code === key.Down || code === key.Left
              ? -1
              : 1);
          const value =
            code === key.Home
              ? m.min
              : code === key.End
                ? m.max
                : m.values.getValue()[focused] + delta;
          showRing(true);
          focus(change(m, focused, value));
        }
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.ContextActionPriority.High.Value,
      key.Home,
      key.End,
      key.PageUp,
      key.PageDown,
      key.Left,
      key.Right,
      key.Up,
      key.Down,
    );
    return () => {
      outside.Disconnect();
      actions.UnbindAction(name);
    };
  }, [focused, page, m]);
  function begin(node: TextButton, event: InputObject) {
    const mouse = Enum.UserInputType.MouseButton1;
    if (
      !page ||
      m.disabled ||
      cleanup.current ||
      (event.UserInputType !== mouse &&
        event.UserInputType !== Enum.UserInputType.Touch)
    )
      return;
    const input = game.GetService("UserInputService");
    const travel = (vertical ? node.AbsoluteSize.Y : node.AbsoluteSize.X) - d;
    if (travel <= 0) return;
    function distance(e: InputObject) {
      return (
        (vertical
          ? node.AbsolutePosition.Y + node.AbsoluteSize.Y - e.Position.Y
          : e.Position.X - node.AbsolutePosition.X) - r
      );
    }
    const start = distance(event);
    let index = 0,
      nearest = math.huge;
    m.values.getValue().forEach((v, i) => {
      const delta = start - (travel * (v - m.min)) / (m.max - m.min);
      if (
        math.abs(delta) < math.abs(nearest) ||
        (delta === nearest && delta > 0)
      ) {
        nearest = delta;
        index = i;
      }
    });
    const grab = math.abs(nearest) <= r ? nearest : 0;
    // Coincident thumbs have no distinct hit regions. Resolve the tie on
    // the first movement so a collapsed range can expand in either direction.
    let chooseSide = grab !== 0 || nearest === 0;
    function move(e: InputObject) {
      const delta = distance(e) - start;
      if (chooseSide && delta !== 0) {
        chooseSide = false;
        const current = m.values.getValue();
        const direction = delta > 0 ? 1 : -1;
        const previous = index;
        while (current[index + direction] === current[index])
          index += direction;
        if (previous !== index) {
          focus(index);
          hold(index);
        }
      }
      const active = change(
        m,
        index,
        m.min + ((distance(e) - grab) / travel) * (m.max - m.min),
      );
      if (active !== index) {
        index = active;
        focus(active);
        hold(active);
      }
    }
    showRing(false);
    focus(index);
    hold(index);
    if (grab === 0) move(event);
    const changed = input.InputChanged.Connect((e) => {
      if (
        e === event ||
        (event.UserInputType === mouse &&
          e.UserInputType === Enum.UserInputType.MouseMovement)
      )
        move(e);
    });
    function release() {
      cleanup.current?.();
      hold(-1);
    }
    const ended = input.InputEnded.Connect((e) => {
      if (
        e === event ||
        (event.UserInputType === mouse && e.UserInputType === mouse)
      )
        release();
    });
    const blur = input.WindowFocusReleased.Connect(release);
    cleanup.current = () => {
      changed.Disconnect();
      ended.Disconnect();
      blur.Disconnect();
      cleanup.current = undefined;
    };
  }
  const start = (v: number[]) =>
    v.size() > 1 ? position(m, v[0], r) : new UDim();
  const thick = new UDim(0, thickness);
  return (
    <textbutton
      key={"Track" + (axis + 1)}
      Text=""
      BackgroundTransparency={1}
      AutoButtonColor={false}
      Interactable={!m.disabled}
      Selectable={!m.disabled}
      Position={control.pos.add(
        UDim2.fromOffset(vertical ? shift : 0, vertical ? 0 : shift),
      )}
      Size={
        vertical
          ? new UDim2(new UDim(0, d), control.size.Y)
          : new UDim2(control.size.X, new UDim(0, d))
      }
      Event={{
        InputBegan: begin,
        SelectionGained: () => {
          showRing(true);
          focus(0);
        },
        SelectionLost: () => focus(-1),
      }}
    >
      <frame
        key="Rail"
        {...colors(rail)}
        AnchorPoint={center}
        Position={UDim2.fromScale(0.5, 0.5)}
        Size={
          vertical
            ? new UDim2(0, thickness, 1, -top - bottom)
            : new UDim2(1, -left - right, 0, thickness)
        }
      >
        <Decor s={rail} />
      </frame>
      <frame
        key="Fill"
        {...colors(indicator)}
        ZIndex={2}
        AnchorPoint={vertical ? new Vector2(0.5, 1) : new Vector2(0, 0.5)}
        Position={m.values.map((v) => {
          const a = start(v).add(new UDim(0, m.offset));
          return vertical ? new UDim2(mid, fill.sub(a)) : new UDim2(a, mid);
        })}
        Size={m.values.map((v) => {
          const w = position(m, v[v.size() - 1], r).sub(start(v));
          return vertical ? new UDim2(thick, w) : new UDim2(w, thick);
        })}
      >
        <Decor s={indicator} />
      </frame>
      {m.initial.map((_, i) => (
        <Thumb
          key={i === 0 ? "Thumb" : "Thumb" + (i + 1)}
          m={m}
          s={thumb}
          index={i}
          held={held === i}
          focused={keyboard && focused === i}
        />
      ))}
    </textbutton>
  );
}
export function RangeReadout({ s, series }: { s: Rule; series: string[][] }) {
  const m = React.useContext(Ranges)[0];
  const right = s.pos.X.Scale === 1;
  return (
    <textlabel
      key="Readout"
      {...colors(s)}
      {...label(s)}
      Position={right ? UDim2.fromOffset(0, s.pos.Y.Offset) : s.pos}
      Size={new UDim2(fill, s.size.Y)}
      TextXAlignment={
        right ? Enum.TextXAlignment.Right : Enum.TextXAlignment.Left
      }
      Text={m.values.map((values) =>
        values.map((v, i) => series[i][(v - m.min) / m.step]).join(""),
      )}
    >
      <Decor s={s} />
    </textlabel>
  );
}
export function RangeNumber({
  s,
  axis,
  index,
}: {
  s: Rule;
  axis: number;
  index: number;
}) {
  const m = React.useContext(Ranges)[axis];
  return (
    <textbox
      key="Number"
      {...colors(s)}
      {...label(s)}
      Position={s.pos}
      Size={s.size}
      TextXAlignment={
        s.alignLeft ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Center
      }
      ClearTextOnFocus={false}
      Text={m.values.map((v) => tostring(v[index]))}
      Event={{
        FocusLost: (node) => {
          const value = tonumber(node.Text);
          if (value !== undefined && value === value)
            change(m, index, value, true);
          node.Text = tostring(m.values.getValue()[index]);
        },
      }}
    >
      <Decor s={s} />
      {s.alignLeft && <uipadding PaddingLeft={new UDim(0, s.editor!.left)} />}
    </textbox>
  );
}
function count(m: Model, v: number[]) {
  return m.counts![v[1] - m.min + 1] - m.counts![v[0] - m.min];
}
export function RangeBar({ s, limits }: { s: Rule; limits: number[] }) {
  const m = React.useContext(Ranges)[0];
  const on = m.values.map(
    (v) => count(m, v) > 0 && v[0] <= limits[1] && v[1] >= limits[0],
  );
  return (
    <frame key="Bar" {...colors(s, on)} Position={s.pos} Size={s.size}>
      <Decor s={s} />
    </frame>
  );
}
interface Action {
  delta?: number;
  reset?: number[];
  template?: string[];
}
export function RangeButton({
  s,
  action,
  children,
}: React.PropsWithChildren<{ s: Rule; action: Action }>) {
  const models = React.useContext(Ranges);
  const m = models[0];
  const [over, hover] = React.useBinding(false);
  const { template, delta, reset } = action;
  return (
    <textbutton
      {...colors(s, over)}
      {...label(s, over)}
      AutoButtonColor={false}
      Position={s.pos}
      Size={s.size}
      Interactable={
        delta === undefined
          ? true
          : m.values.map((v) => (delta > 0 ? v[0] < m.max : v[0] > m.min))
      }
      Text={
        template
          ? m.values.map((v) => template[0] + count(m, v) + template[1])
          : s.text
      }
      Change={{
        GuiState: (n) =>
          hover(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
      Event={{
        Activated: () => {
          if (reset) models.forEach((a, i) => change(a, 0, reset[i]));
          if (delta !== undefined) change(m, 0, m.values.getValue()[0] + delta);
        },
      }}
    >
      <Decor s={s} />
      <Hot.Provider value={over}>{children}</Hot.Provider>
    </textbutton>
  );
}
export function RangeSubmit({
  parts,
  idle,
  busy,
  spinner,
  delay,
  period,
}: {
  parts: string[];
  idle: Rule;
  busy: Rule;
  spinner: Rule;
  delay: number;
  period: number;
}) {
  const m = React.useContext(Ranges)[0];
  return (
    <Submit
      idle={idle}
      busy={busy}
      spinner={spinner}
      delay={delay}
      period={period}
      message={() => parts[0] + m.values.getValue().join(parts[1])}
    />
  );
}
