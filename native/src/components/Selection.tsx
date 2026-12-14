import React from "@rbxts/react";
import { PageActive, ease } from "./shared";

interface Paint {
  bg: Color3;
  bt: number;
  fg: Color3;
  ft: number;
}
export interface Rule {
  pos: UDim2;
  size: UDim2;
  z: number;
  radius: number;
  base: Paint;
  hot: Paint;
  border: number;
  edge: number;
  line: Color3;
  fade: number;
  font: Font;
  px: number;
  text: string;
  duration: number;
  curve: number[];
  mask?: number[][];
  hoverPaint?: boolean;
  min?: number;
  leading?: number;
  press?: { x: number; width: number; duration: number; delay: number };
  wraps?: [number, number, string][];
  ring?: { width: number; color: Color3; fade: number };
  editor?: {
    placeholder: string;
    value: string;
    disabled: boolean;
    readOnly: boolean;
    multi: boolean;
    hint: Color3;
    fade: number;
    left: number;
    right: number;
    top: number;
    bottom: number;
    line: number;
  };
}
interface Props {
  name: string;
  s: Rule;
  order?: number;
}
interface Manager {
  choose: (i: number) => void;
  focus: (i: number) => void;
  focused: number;
}
const Keys = React.createContext<Manager>(undefined!);
export const Hot = React.createContext<React.Binding<boolean> | undefined>(
  undefined,
);
const input = game.GetService("UserInputService");
const actions = game.GetService("ContextActionService");
const action = "Coss.SelectionNavigation";
let release: (() => void) | undefined;

export function Selection({
  initial,
  vertical,
  count,
  followsFocus,
  transitions,
  render,
}: {
  initial: number;
  vertical: boolean;
  count: number;
  followsFocus: boolean;
  transitions?: number[][];
  render: (index: number) => React.ReactNode;
}) {
  const active = React.useContext(PageActive);
  const [selected, setSelected] = React.useState(initial);
  const choose = (index: number) =>
    setSelected((previous) =>
      transitions ? transitions[previous][index] : index,
    );
  const [focused, setFocus] = React.useState(-1);
  const owner = React.useRef<() => void>();
  const focus = (value: number) => {
    if (!active) return;
    release?.();
    let index = value;
    const previous = vertical ? Enum.KeyCode.Up : Enum.KeyCode.Left;
    const forward = vertical ? Enum.KeyCode.Down : Enum.KeyCode.Right;
    const outside = input.InputBegan.Connect((event) => {
      if (
        event.UserInputType === Enum.UserInputType.MouseButton1 ||
        event.UserInputType === Enum.UserInputType.Touch
      )
        release?.();
    });
    const blur = () => {
      if (release !== blur) return;
      actions.UnbindAction(action);
      outside.Disconnect();
      release = undefined;
      owner.current = undefined;
      setFocus(-1);
    };
    release = blur;
    owner.current = blur;
    // Roblox camera controls consume horizontal arrows at normal priority.
    // Only the focused list owns its axis. Leave all other controls alone.
    actions.BindActionAtPriority(
      action,
      (_, phase, event) => {
        if (
          input.GetFocusedTextBox() ||
          game.GetService("GuiService").MenuIsOpen
        )
          return Enum.ContextActionResult.Pass;
        if (phase !== Enum.UserInputState.Begin)
          return Enum.ContextActionResult.Sink;
        const key = event.KeyCode;
        if (key === forward) index = (index + 1) % count;
        else if (key === previous) index = (index + count - 1) % count;
        else if (key === Enum.KeyCode.Home) index = 0;
        else if (key === Enum.KeyCode.End) index = count - 1;
        else {
          choose(index);
          return Enum.ContextActionResult.Sink;
        }
        setFocus(index);
        if (followsFocus) choose(index);
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.ContextActionPriority.High.Value,
      previous,
      forward,
      Enum.KeyCode.Home,
      Enum.KeyCode.End,
      Enum.KeyCode.Return,
      Enum.KeyCode.Space,
    );
  };
  React.useLayoutEffect(
    () => () => owner.current?.(),
    [active, count, vertical, followsFocus],
  );
  return (
    <Keys.Provider value={{ choose, focus, focused: active ? focused : -1 }}>
      {render(selected)}
    </Keys.Provider>
  );
}

function Decor({ s }: { s: Rule }) {
  const left = s.edge === 3;
  return (
    <>
      {/* Native BuilderSans centers its baseline one pixel lower at these sizes.
          Keep the line box, borders and pointer target at the CSS dimensions. */}
      {s.text !== "" && (
        <uipadding
          PaddingTop={new UDim(0, -1)}
          PaddingBottom={new UDim(0, 1)}
        />
      )}
      {s.radius > 0 && <uicorner CornerRadius={new UDim(0, s.radius)} />}
      {s.ring && (
        <uistroke
          key="FocusRing"
          ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
          BorderStrokePosition={Enum.BorderStrokePosition.Outer}
          Thickness={s.ring.width}
          Color={s.ring.color}
          Transparency={s.ring.fade}
        />
      )}
      {s.border > 0 &&
        s.fade < 1 &&
        (s.edge === 0 ? (
          <uistroke
            ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
            BorderStrokePosition={Enum.BorderStrokePosition.Inner}
            Thickness={s.border}
            Color={s.line}
            Transparency={s.fade}
          />
        ) : (
          <frame
            key="Edge"
            BackgroundColor3={s.line}
            BackgroundTransparency={s.fade}
            BorderSizePixel={0}
            Position={left ? new UDim2() : new UDim2(0, 0, 1, -s.border)}
            Size={
              left ? new UDim2(0, s.border, 1, 0) : new UDim2(1, 0, 0, s.border)
            }
          />
        ))}
    </>
  );
}
function colors(s: Rule, over?: React.Binding<boolean>) {
  return {
    BackgroundColor3: over
      ? over.map((on) => (on ? s.hot : s.base).bg)
      : s.base.bg,
    BackgroundTransparency: over
      ? over.map((on) => (on ? s.hot : s.base).bt)
      : s.base.bt,
    BorderSizePixel: 0,
  };
}
function label(s: Rule, over?: React.Binding<boolean>) {
  return {
    FontFace: s.font,
    TextSize: s.px,
    Text: s.text,
    TextColor3: over ? over.map((on) => (on ? s.hot : s.base).fg) : s.base.fg,
    TextTransparency: over
      ? over.map((on) => (on ? s.hot : s.base).ft)
      : s.base.ft,
  };
}

function Glyph({ s, over }: { s: Rule; over?: React.Binding<boolean> }) {
  // Keep the mask instances stable across value changes.
  const [paint, update] = React.useBinding(s);
  React.useLayoutEffect(() => {
    update(s);
  }, [s]);
  const colors = React.useMemo(
    () =>
      over
        ? React.joinBindings({ paint, over }).map(({ paint, over }) =>
            over ? paint.hot : paint.base,
          )
        : paint.map((rule) => rule.base),
    [over, paint],
  );
  const runs = React.useMemo(
    () =>
      s.mask!.map(([x, y, w, a], i) => (
        <frame
          key={tostring(i)}
          Size={UDim2.fromOffset(w, 1)}
          Position={UDim2.fromOffset(x, y)}
          BorderSizePixel={0}
          BackgroundColor3={colors.map((p) => p.fg)}
          BackgroundTransparency={colors.map((p) => 1 - ((1 - p.ft) * a) / 255)}
        />
      )),
    [s.mask, colors],
  );
  return (
    <frame
      key="Icon"
      Size={s.size}
      Position={s.pos}
      BorderSizePixel={0}
      BackgroundTransparency={1}
    >
      {runs}
    </frame>
  );
}

export function Region({
  name,
  s,
  order,
  children,
}: React.PropsWithChildren<Props>) {
  const over = React.useContext(Hot);
  const hot = s.hoverPaint ? over : undefined;
  if (s.mask) return <Glyph s={s} over={hot} />;
  const box = {
    ...colors(s, hot),
    Size: s.size,
    Position: s.pos,
    LayoutOrder: order ?? 0,
  };
  if (s.text !== "")
    return (
      <textlabel
        key={name}
        {...box}
        {...label(s, hot)}
        TextXAlignment={
          s.leading !== undefined
            ? Enum.TextXAlignment.Left
            : Enum.TextXAlignment.Center
        }
        LineHeight={s.leading !== undefined ? s.leading / s.px : 1}
      >
        <Decor s={s} />
        {children}
      </textlabel>
    );
  return (
    <frame key={name} {...box}>
      <Decor s={s} />
      {children}
    </frame>
  );
}

export function Target({
  s,
  name,
  index,
  children,
  tip,
  focusRule,
  order,
}: React.PropsWithChildren<
  Props & { index: number; tip?: Rule; focusRule?: Rule }
>) {
  const { focus, choose, focused } = React.useContext(Keys);
  const [over, setOver] = React.useBinding(false);
  const [shown, show] = React.useBinding(false);
  const timer = React.useRef<thread>();
  const active = React.useContext(PageActive);
  const cancel = () => {
    if (timer.current) task.cancel(timer.current);
    timer.current = undefined;
    show(false);
  };
  React.useEffect(() => {
    if (!active) cancel();
    return cancel;
  }, [active]);
  return (
    <textbutton
      key={name}
      LayoutOrder={order}
      {...colors(s, over)}
      {...label(s, over)}
      Position={s.pos}
      Size={s.size}
      AutoButtonColor={false}
      Change={{
        GuiState: (n) =>
          setOver(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
      Event={{
        Activated: () => {
          focus(index);
          choose(index);
          cancel();
        },
        SelectionGained: () => focus(index),
        MouseEnter: () => {
          if (tip) {
            cancel();
            timer.current = task.delay(0.6, () => {
              timer.current = undefined;
              show(true);
            });
          }
        },
        MouseLeave: cancel,
      }}
    >
      <Decor s={s} />
      {focused === index && (
        <uistroke
          ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
          key="FocusRing"
          BorderStrokePosition={Enum.BorderStrokePosition.Outer}
          Color={focusRule?.ring?.color ?? s.base.fg}
          Thickness={focusRule?.ring?.width ?? 2}
          Transparency={focusRule?.ring?.fade ?? 0.5}
        />
      )}
      {children !== undefined && (
        <Hot.Provider value={over}>{children}</Hot.Provider>
      )}
      {tip && (
        <textlabel
          key="Tooltip"
          Visible={shown}
          ZIndex={20}
          {...colors(tip)}
          {...label(tip)}
          Size={tip.size}
          AnchorPoint={new Vector2(0.5, 1)}
          Position={new UDim2(0.5, 0, 0, -4)}
        >
          <Decor s={tip} />
        </textlabel>
      )}
    </textbutton>
  );
}

export function Indicator({ name, s }: Props) {
  const [pos, setPos] = React.useBinding(s.pos);
  const [size, setSize] = React.useBinding(s.size);
  React.useLayoutEffect(() => {
    const from = pos.getValue(),
      startSize = size.getValue();
    if (from === s.pos && startSize === s.size) return;
    if (!s.duration) {
      setPos(s.pos);
      setSize(s.size);
      return;
    }
    const start = os.clock();
    const step = game.GetService("RunService").PreRender.Connect(() => {
      const elapsed = (os.clock() - start) / s.duration;
      const t = ease(elapsed, s.curve);
      setPos(from.Lerp(s.pos, t));
      setSize(startSize.Lerp(s.size, t));
      if (elapsed >= 1) step.Disconnect();
    });
    return () => step.Disconnect();
  }, [s]);
  return (
    <frame key={name} {...colors(s)} Position={pos} Size={size} ZIndex={s.z}>
      <Decor s={s} />
    </frame>
  );
}
