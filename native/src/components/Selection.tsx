import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { PageActive, ease } from "./shared";

interface Paint {
  bg: Color3;
  bt: number;
  fg: Color3;
  ft: number;
}
export interface Rule {
  hint?: {
    popover?: boolean;
    side: "top" | "right";
    gap: number;
    delay: number;
    timeout: number;
  };
  motionY?: number;
  rowHover?: { color: Color3; fade: number };
  rowSelected?: Color3;
  tableRight?: number;
  tableMin?: number;
  scroll?: {
    width: number;
    height: number;
    margin: number;
    thickness: number;
    fade: number;
    color: Color3;
    transparency: number;
    radius: number;
    background: Color3;
    duration: number;
    delay: number;
    show: number;
    curve: number[];
  };
  metrics?: {
    fade: number;
    margin: number;
    top: number;
    limit: number;
    cap: number;
    gutter: number;
    pad: number;
    inset: number;
    gap: number;
  };
  pos: UDim2;
  size: UDim2;
  minHeight?: number;
  z: number;
  radius: number;
  caret?: { height: number; color: Color3; fade: number };
  sweep?: {
    angle: number;
    start: number;
    end: number;
    period: number;
    delay: number;
    color: Color3;
    fade: number;
  };
  alignLeft?: boolean;
  alignRight?: boolean;
  branch?: {
    index: number;
    x: number;
    y: number;
    width: number;
    height: number;
    delay: number;
  };
  trail?: { width: number; height: number; points: [number, number][] }[];
  capWidth?: number;
  minWidth?: number;
  railInsets?: number[];
  dragScale?: number;
  scrollbar?: number;
  base: Paint;
  hot: Paint;
  border: number;
  edge: number;
  line: Color3;
  fade: number;
  font: Font;
  px: number;
  textShift?: number;
  text: string;
  duration: number;
  curve: number[];
  mask?: number[][];
  layers?: number[][];
  groupFade?: number;
  disabled?: boolean;
  corners?: number[];
  rim?: {
    left: number;
    right: number;
    top: boolean;
    inset: number;
    color: Color3;
    fade: number;
  };
  pressedRim?: Rule["rim"];
  sides?: number[];
  insets?: number[];
  keyRing?: { width: number; color: Color3; fade: number; offset: number };
  overlays?: { color: Color3; fade: number }[];
  hoverPaint?: boolean;
  focusIndex?: number;
  mark?: "Mixed" | "Check";
  min?: number;
  medium?: boolean;
  rotation?: number;
  textInset?: number;
  optionWidths?: number[];
  wrappedRows?: { index: number; height: number; lines: string[] }[];
  pressFade?: number;
  leading?: number;
  press?: { x: number; width: number; duration: number; delay: number };
  wraps?: [number, number, string][];
  ring?: { width: number; color: Color3; fade: number; offset?: number };
  editor?: {
    placeholder: string;
    value: string;
    disabled: boolean;
    readOnly: boolean;
    masked?: boolean;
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
  stack?: number;
  name: string;
  s: Rule;
  order?: number;
}
interface Manager {
  choose: (i: number) => void;
  focus: (i: number) => void;
  focused: number;
  hovered: React.Binding<number>;
  hover: (index: number, on: boolean) => void;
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
  sharedHint,
  transitions,
  machine,
  navigation,
  render,
}: {
  initial: number;
  vertical: boolean;
  count: number;
  followsFocus: boolean;
  sharedHint?: boolean;
  transitions?: number[][];
  machine?: string;
  navigation?: number[][];
  render: (index: number, update: (value: number) => void) => React.ReactNode;
}) {
  const active = React.useContext(PageActive);
  const [selected, setSelected] = React.useState(initial);
  // Fixed-width cells hold the visible value followed by each click target.
  // Preserve hidden parent history without allocating state tables on mount.
  const cell = (state: number, column: number) => {
    const start = 1 + 4 * (state * (count + 1) + column);
    return tonumber(machine!.sub(start, start + 3), 16)!;
  };
  const choose = (index: number) =>
    setSelected((previous) =>
      machine
        ? cell(previous, index + 1)
        : transitions
          ? transitions[previous][index]
          : index,
    );
  const [hovered, setHovered] = React.useBinding(-1);
  const hover = (index: number, on: boolean) => {
    if (!navigation) return;
    if (on) setHovered(index);
    else if (hovered.getValue() === index) setHovered(-1);
  };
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
    const extra =
      navigation?.[index]?.size() === 6
        ? [Enum.KeyCode.Down, Enum.KeyCode.Up]
        : [];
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
        const destination = navigation?.[index];
        if (
          destination &&
          (key === forward ||
            key === previous ||
            key === Enum.KeyCode.Home ||
            key === Enum.KeyCode.End ||
            key === Enum.KeyCode.Down ||
            key === Enum.KeyCode.Up)
        ) {
          const nextIndex =
            destination[
              key === forward
                ? 0
                : key === previous
                  ? 1
                  : key === Enum.KeyCode.Home
                    ? 2
                    : key === Enum.KeyCode.End
                      ? 3
                      : key === Enum.KeyCode.Down
                        ? 4
                        : 5
            ];
          if (nextIndex === undefined || nextIndex < 0)
            return Enum.ContextActionResult.Pass;
          index = nextIndex;
        } else if (key === forward) index = (index + 1) % count;
        else if (key === previous) index = (index + count - 1) % count;
        else if (key === Enum.KeyCode.Home) index = 0;
        else if (key === Enum.KeyCode.End) index = count - 1;
        else {
          if (machine) setFocus(index);
          choose(index);
          return Enum.ContextActionResult.Sink;
        }
        setFocus(index);
        if (followsFocus) choose(index);
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.ContextActionPriority.High.Value,
      Enum.KeyCode.Space,
      ...(machine
        ? []
        : [
            previous,
            forward,
            Enum.KeyCode.Home,
            Enum.KeyCode.End,
            Enum.KeyCode.Return,
            ...extra,
          ]),
    );
  };
  React.useLayoutEffect(
    () => () => owner.current?.(),
    [active, count, vertical, followsFocus],
  );
  return (
    <Keys.Provider
      value={{ choose, focus, hovered, hover, focused: active ? focused : -1 }}
    >
      <HintGroup shared={sharedHint}>
        {render(machine ? cell(selected, 0) : selected, setSelected)}
      </HintGroup>
    </Keys.Provider>
  );
}

// Only siblings in the same provider bypass the initial hover delay.
interface HintClock {
  untilTime: number;
  present?: (target: GuiButton, rule: Rule) => void;
  release?: (target: GuiButton) => void;
}
const Warm = React.createContext<HintClock | undefined>(undefined);
export function HintGroup({
  children,
  shared,
}: React.PropsWithChildren<{ shared?: boolean }>) {
  const clock = React.useMemo(() => ({ untilTime: 0 }), []);
  return shared ? (
    <SharedHints>{children}</SharedHints>
  ) : (
    <Warm.Provider value={clock}>{children}</Warm.Provider>
  );
}

// The compiler enables this path only when the popup paint is invariant.
// Hand off the visible surface between siblings without remounting a ScreenGui.
function SharedHints({ children }: React.PropsWithChildren<{}>) {
  const [rule, mount] = React.useState<Rule>();
  const [text, setText] = React.useBinding("");
  const [size, setSize] = React.useBinding(new UDim2());
  const [position, setPosition] = React.useBinding(new UDim2());
  const clock = React.useMemo(() => {
    let current: GuiButton | undefined;
    let pending: thread | undefined;
    function cancel() {
      if (pending) {
        task.cancel(pending);
        pending = undefined;
      }
    }
    return {
      untilTime: 0,
      present: (target: GuiButton, s: Rule) => {
        cancel();
        setText(s.text);
        setSize(s.size);
        setPosition(anchorPosition(target, s, s.hint!));
        if (!current) mount(s);
        current = target;
      },
      release: (target: GuiButton) => {
        if (current !== target || pending) return;
        // MouseLeave may fire before MouseEnter on the same input sample.
        pending = task.delay(0, () => {
          pending = undefined;
          current = undefined;
          mount(undefined);
        });
      },
      dispose() {
        cancel();
        current = undefined;
      },
    };
  }, []);
  React.useLayoutEffect(() => () => clock.dispose(), [clock]);
  return (
    <Warm.Provider value={clock}>
      {children}
      {rule &&
        createPortal(
          <screengui
            key="CossTooltip"
            DisplayOrder={110}
            ResetOnSpawn={false}
            ScreenInsets={Enum.ScreenInsets.None}
            ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
          >
            <textlabel
              key="Surface"
              {...colors(rule)}
              {...label(rule)}
              Text={text}
              Size={size}
              Position={position}
            >
              <Decor s={rule} />
            </textlabel>
          </screengui>,
          game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
        )}
    </Warm.Provider>
  );
}

export function anchorPosition(
  button: GuiButton,
  s: Rule,
  spec: { side: "top" | "right"; gap: number },
) {
  const screen = game.GetService("Workspace").CurrentCamera!.ViewportSize;
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const pos = button.AbsolutePosition.add(inset),
    size = button.AbsoluteSize;
  const w = s.size.X.Offset,
    h = s.size.Y.Offset;
  const margin = 5;
  let x = pos.X + (size.X - w) / 2,
    y = pos.Y - h - spec.gap;
  if (spec.side === "right") {
    x = pos.X + size.X + spec.gap;
    if (x + w > screen.X - margin) x = pos.X - w - spec.gap;
    y = pos.Y + (size.Y - h) / 2;
  } else if (y < margin) y = pos.Y + size.Y + spec.gap;
  x = math.clamp(x, margin, math.max(margin, screen.X - w - margin));
  y = math.clamp(y, margin, math.max(margin, screen.Y - h - margin));
  return UDim2.fromOffset(math.round(x), math.round(y));
}
// Hover opens a field popover temporarily. Activation pins it until a second
// activation, outside press or Escape. Only watch global input while visible.
function bindInfo(
  button: GuiButton,
  delay: number,
  surface: React.RefObject<TextLabel>,
  show: (button?: GuiButton) => void,
) {
  const input = game.GetService("UserInputService");
  let timer: thread | undefined;
  let outside: RBXScriptConnection | undefined;
  let pinned = false;
  const listeners: RBXScriptConnection[] = [];
  function clearTimer() {
    if (timer) {
      task.cancel(timer);
      timer = undefined;
    }
  }
  function close() {
    clearTimer();
    pinned = false;
    outside?.Disconnect();
    outside = undefined;
    show(undefined);
  }
  function open() {
    timer = undefined;
    if (outside) return;
    show(button);
    outside = input.InputBegan.Connect((key) => {
      if (key.KeyCode === Enum.KeyCode.Escape) {
        close();
        return;
      }
      if (
        key.UserInputType !== Enum.UserInputType.MouseButton1 &&
        key.UserInputType !== Enum.UserInputType.Touch
      )
        return;
      // InputObject.Position and AbsolutePosition already share the GUI origin.
      const point = new Vector2(key.Position.X, key.Position.Y);
      function inside(node?: GuiObject) {
        if (!node) return false;
        const offset = point.sub(node.AbsolutePosition);
        return (
          offset.X >= 0 &&
          offset.Y >= 0 &&
          offset.X < node.AbsoluteSize.X &&
          offset.Y < node.AbsoluteSize.Y
        );
      }
      if (!inside(button) && !inside(surface.current)) close();
    });
  }
  function leave() {
    if (pinned) return;
    clearTimer();
    if (outside)
      timer = task.delay(0.1, () => {
        timer = undefined;
        close();
      });
  }
  listeners.push(
    button.MouseEnter.Connect(() => {
      clearTimer();
      if (!outside) timer = task.delay(delay, open);
    }),
    button.MouseLeave.Connect(leave),
    button.Activated.Connect(() => {
      if (pinned) {
        close();
        return;
      }
      clearTimer();
      pinned = true;
      open();
    }),
    button.GetPropertyChangedSignal("AbsolutePosition").Connect(close),
  );
  return {
    enter: clearTimer,
    leave,
    disconnect: () => {
      for (const connection of listeners) connection.Disconnect();
      close();
    },
  };
}
export function Hint({ s }: { s: Rule }) {
  const surface = React.useRef<TextLabel>();
  const info = React.useRef<ReturnType<typeof bindInfo>>();
  const marker = React.useRef<Frame>();
  const clock = React.useContext(Warm);
  const active = React.useContext(PageActive);
  const [anchor, show] = React.useState<GuiButton>();
  const spec = s.hint!;
  React.useLayoutEffect(() => {
    const button = marker.current?.Parent;
    if (!active || !button?.IsA("GuiButton")) return;
    if (spec.popover) {
      const binding = bindInfo(button, spec.delay, surface, show);
      info.current = binding;
      return () => {
        binding.disconnect();
        info.current = undefined;
      };
    }
    let pending: thread | undefined;
    let opened = false;
    let escape: RBXScriptConnection | undefined;
    function listen() {
      escape = game.GetService("UserInputService").InputBegan.Connect((key) => {
        if (key.KeyCode === Enum.KeyCode.Escape) close();
      });
    }
    function close() {
      escape?.Disconnect();
      escape = undefined;
      if (pending) {
        task.cancel(pending);
        pending = undefined;
      }
      if (opened) {
        if (clock && spec.timeout > 0)
          clock.untilTime = os.clock() + spec.timeout;
        opened = false;
        if (clock?.release) clock.release(button as GuiButton);
        else show(undefined);
      }
    }
    function open() {
      pending = undefined;
      opened = true;
      if (clock && spec.timeout > 0) clock.untilTime = math.huge;
      if (clock?.present) clock.present(button as GuiButton, s);
      else show(button as GuiButton);
    }
    const events = [
      button.MouseEnter.Connect(() => {
        close();
        listen();
        if (clock && spec.timeout > 0 && clock.untilTime > os.clock()) open();
        else pending = task.delay(spec.delay, open);
      }),
      button.MouseLeave.Connect(close),
      button.MouseButton1Down.Connect(close),
      button.SelectionGained.Connect(() => {
        close();
        listen();
        open();
      }),
      button.SelectionLost.Connect(close),
      button.GetPropertyChangedSignal("AbsolutePosition").Connect(close),
    ];
    return () => {
      for (const e of events) e.Disconnect();
      close();
    };
  }, [active, s, clock]);
  function popup(button: GuiButton) {
    const position = anchorPosition(button, s, spec);
    return createPortal(
      <screengui
        key={spec.popover ? "CossFieldPopover" : "CossTooltip"}
        DisplayOrder={110}
        ResetOnSpawn={false}
        ScreenInsets={Enum.ScreenInsets.None}
        ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      >
        <textlabel
          key="Surface"
          ref={surface}
          Active={spec.popover}
          Event={
            spec.popover
              ? {
                  MouseEnter: () => info.current?.enter(),
                  MouseLeave: () => info.current?.leave(),
                }
              : undefined
          }
          {...colors(s)}
          {...label(s)}
          Size={s.size}
          Position={position}
        >
          <Decor s={s} />
        </textlabel>
      </screengui>,
      game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
    );
  }
  return (
    <>
      <frame key="HintAnchor" Visible={false} Size={new UDim2()} ref={marker} />
      {active && anchor && popup(anchor)}
    </>
  );
}

function Corners({ s }: { s: Rule }) {
  const c = s.corners;
  if (!c)
    return s.radius > 0 ? (
      <uicorner CornerRadius={new UDim(0, s.radius)} />
    ) : undefined;
  return (
    <uicorner
      TopLeftRadius={new UDim(0, c[0])}
      TopRightRadius={new UDim(0, c[1])}
      BottomRightRadius={new UDim(0, c[2])}
      BottomLeftRadius={new UDim(0, c[3])}
    />
  );
}

// Move the stroke just outside the clipping box on each omitted edge.
// The neighboring item or separator owns that boundary in the source CSS.
function PartialStroke({ s }: { s: Rule }) {
  const [top, right, bottom, left] = s.sides!.map((side) => s.border - side);
  return (
    <frame
      key="Border"
      Position={
        s.text !== "" ? UDim2.fromOffset(-(s.textInset ?? 0), 1) : undefined
      }
      ClipsDescendants
      BackgroundTransparency={1}
      Size={new UDim2(1, s.textInset ?? 0, 1, 0)}
    >
      <frame
        BackgroundTransparency={1}
        Position={UDim2.fromOffset(-left, -top)}
        Size={new UDim2(1, left + right, 1, top + bottom)}
      >
        <Corners s={s} />
        <uistroke
          BorderStrokePosition={Enum.BorderStrokePosition.Inner}
          Thickness={s.border}
          Color={s.line}
          Transparency={s.fade}
        />
      </frame>
    </frame>
  );
}

export function GroupDivider({ name, s }: Props) {
  const { hovered } = React.useContext(Keys);
  const paint = hovered.map((i) => s.overlays![i + 1]);
  return (
    <frame key={name} {...colors(s)} Position={s.pos} Size={s.size}>
      <frame
        key="Before"
        BorderSizePixel={0}
        Size={UDim2.fromScale(1, 1)}
        BackgroundColor3={paint.map((p) => p.color)}
        BackgroundTransparency={paint.map((p) => p.fade)}
      />
    </frame>
  );
}

function RadioFocus({ s }: { s: Rule }) {
  const { focused } = React.useContext(Keys);
  if (focused !== s.focusIndex || !s.keyRing) return undefined;
  return (
    <uistroke
      key="FocusRing"
      ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
      BorderStrokePosition={Enum.BorderStrokePosition.Outer}
      BorderOffset={new UDim(0, s.keyRing.offset)}
      Color={s.keyRing.color}
      Thickness={s.keyRing.width}
      Transparency={s.keyRing.fade}
    />
  );
}
function RimStrip({
  r,
  visible,
}: {
  r: NonNullable<Rule["rim"]>;
  visible?: React.Binding<boolean>;
}) {
  return (
    <frame
      Visible={visible}
      BackgroundColor3={r.color}
      BackgroundTransparency={r.fade}
      BorderSizePixel={0}
      Position={
        new UDim2(0, r.left, r.top ? 0 : 1, r.top ? r.inset : -1 - r.inset)
      }
      Size={new UDim2(1, -r.left - r.right, 0, 1)}
    />
  );
}

export function Decor({ s, held }: { s: Rule; held?: React.Binding<boolean> }) {
  const left = s.edge === 3;
  return (
    <>
      {/* Apply the compiled BuilderSans baseline adjustment.
          Keep the line box, borders and pointer target at the CSS dimensions. */}
      {s.text !== "" && (
        <uipadding
          PaddingLeft={new UDim(0, s.textInset ?? 0)}
          PaddingRight={new UDim(0, s.tableRight ?? 0)}
          PaddingTop={new UDim(0, s.textShift ?? -1)}
          PaddingBottom={new UDim(0, -(s.textShift ?? -1))}
        />
      )}
      <Corners s={s} />
      {s.keyRing && s.focusIndex !== undefined && <RadioFocus s={s} />}
      {s.rim && (
        <RimStrip key="Rim" r={s.rim} visible={held?.map((down) => !down)} />
      )}
      {held && s.pressedRim && (
        <RimStrip key="PressedRim" r={s.pressedRim} visible={held} />
      )}
      {s.ring && (
        <uistroke
          key="FocusRing"
          ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
          BorderStrokePosition={Enum.BorderStrokePosition.Outer}
          Thickness={s.ring.width}
          BorderOffset={new UDim(0, s.ring.offset ?? 0)}
          Color={s.ring.color}
          Transparency={s.ring.fade}
        />
      )}
      {s.border > 0 &&
        s.fade < 1 &&
        (s.sides ? (
          <PartialStroke s={s} />
        ) : s.edge === 0 ? (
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
export function colors(s: Rule, over?: React.Binding<boolean>) {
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
export function firstVisible(positions: number[], scrollY: number) {
  // Offsets are computed once per filter. Find the visible slice without
  // scanning hundreds of timezone rows on every scroll event.
  let low = 0,
    high = positions.size();
  while (low < high) {
    const mid = math.floor((low + high) / 2);
    if (positions[mid] <= scrollY) low = mid + 1;
    else high = mid;
  }
  return math.max(0, low - 3);
}

export function label(s: Rule, over?: React.Binding<boolean>) {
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

export function Glyph({
  stack,
  s,
  over,
  rotation,
}: {
  s: Rule;
  over?: React.Binding<boolean>;
  stack?: number;
  rotation?: React.Binding<number>;
}) {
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
      ZIndex={stack}
      Rotation={rotation}
      Size={s.size}
      Position={s.pos}
      BorderSizePixel={0}
      BackgroundTransparency={1}
    >
      {runs}
    </frame>
  );
}

export const FormResult = React.createContext<(message: string) => void>(
  (message) => print(message),
);
export function Spinner({ s, period }: { s: Rule; period: number }) {
  const active = React.useContext(PageActive);
  const [rotation, rotate] = React.useBinding(0);
  React.useLayoutEffect(() => {
    if (!active) return;
    const start = os.clock();
    const connection = game
      .GetService("RunService")
      .PreRender.Connect(() =>
        rotate((((os.clock() - start) % period) * 360) / period),
      );
    return () => connection.Disconnect();
  }, [period, active]);
  return <Glyph s={s} rotation={rotation} />;
}

export function Submit({
  idle,
  busy,
  spinner,
  delay,
  period,
  message,
}: {
  idle: Rule;
  busy: Rule;
  spinner: Rule;
  delay: number;
  period: number;
  message: string | (() => string | undefined);
}) {
  const report = React.useContext(FormResult);
  const timer = React.useRef<thread>();
  const [loading, setLoading] = React.useState(false);
  const [over, hover] = React.useBinding(false);
  const s = loading ? busy : idle;
  React.useEffect(
    () => () => {
      if (timer.current) task.cancel(timer.current);
    },
    [],
  );
  return (
    <textbutton
      key="Submit"
      {...colors(s, loading ? undefined : over)}
      {...label(s, loading ? undefined : over)}
      Size={s.size}
      Position={s.pos}
      Interactable={!loading}
      AutoButtonColor={false}
      Change={{
        GuiState: (n) =>
          hover(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
      Event={{
        Activated: () => {
          if (timer.current) return;
          const result = typeIs(message, "function") ? message() : message;
          setLoading(true);
          timer.current = task.delay(delay, () => {
            timer.current = undefined;
            setLoading(false);
            if (result !== undefined) report(result);
          });
        },
      }}
    >
      <Decor s={s} />
      {loading && <Spinner s={spinner} period={period} />}
    </textbutton>
  );
}

// Keep the SVG geometry mounted. Only the group opacity and outline change
// when a different radio is selected.
function VectorLayers({ s }: { s: Rule }) {
  const layers = React.useMemo(
    () =>
      s.layers!.map(([x, y, w, h, tl, tr, br, bl, r, g, b, a], i) => (
        <frame
          key={tostring(i)}
          ZIndex={i + 1}
          Size={UDim2.fromOffset(w, h)}
          Position={UDim2.fromOffset(x, y)}
          BackgroundColor3={Color3.fromRGB(r, g, b)}
          BackgroundTransparency={1 - a / 255}
          BorderSizePixel={0}
        >
          {tl + tr + br + bl > 0 && (
            <uicorner
              TopLeftRadius={new UDim(0, tl)}
              TopRightRadius={new UDim(0, tr)}
              BottomRightRadius={new UDim(0, br)}
              BottomLeftRadius={new UDim(0, bl)}
            />
          )}
        </frame>
      )),
    [s.layers],
  );
  return (
    <canvasgroup
      key="Vector"
      Size={UDim2.fromScale(1, 1)}
      BackgroundTransparency={1}
      GroupTransparency={s.groupFade}
    >
      <Corners s={s} />
      {layers}
    </canvasgroup>
  );
}

export function Region({
  stack,
  name,
  s,
  order,
  children,
}: React.PropsWithChildren<Props>) {
  const over = React.useContext(Hot);
  const hot = s.hoverPaint ? over : undefined;
  if (s.mask) return <Glyph s={s} over={hot} stack={stack} />;
  const box = {
    ZIndex: stack,
    ...colors(s, hot),
    Size: s.size,
    Position: s.pos,
    Rotation: s.rotation ?? 0,
    LayoutOrder: order ?? 0,
  };
  if (s.text !== "")
    return (
      <textlabel
        key={name}
        {...box}
        {...label(s, hot)}
        TextXAlignment={
          s.tableRight !== undefined
            ? Enum.TextXAlignment.Right
            : s.leading !== undefined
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
      {s.layers && <VectorLayers s={s} />}
      {children}
    </frame>
  );
}

// CSS padding-box backgrounds stop at the inside of a translucent border.
function PaddingFill({ s, over }: { s: Rule; over: React.Binding<boolean> }) {
  const [top, right, bottom, left] = s.insets!;
  const [tl, tr, br, bl] = s.corners ?? [
    s.radius,
    s.radius,
    s.radius,
    s.radius,
  ];
  const radius = (corner: number, x: number, y: number) =>
    new UDim(0, math.max(0, corner - math.max(x, y)));
  return (
    <frame
      key="Fill"
      {...colors(s, over)}
      ZIndex={0}
      Position={UDim2.fromOffset(left, top)}
      Size={new UDim2(1, -left - right, 1, -top - bottom)}
    >
      <uicorner
        TopLeftRadius={radius(tl, left, top)}
        TopRightRadius={radius(tr, right, top)}
        BottomLeftRadius={radius(bl, left, bottom)}
        BottomRightRadius={radius(br, right, bottom)}
      />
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
  linked,
  nestedFocus,
  order,
}: React.PropsWithChildren<
  Props & {
    index: number;
    tip?: Rule;
    focusRule?: Rule;
    linked?: boolean;
    nestedFocus?: boolean;
  }
>) {
  const { focus, choose, focused, hover } = React.useContext(Keys);
  const [over, setOver] = React.useBinding(false);
  const [held, hold] = React.useBinding(false);
  return (
    <textbutton
      key={name}
      LayoutOrder={order}
      {...(s.insets
        ? { BackgroundTransparency: 1, BorderSizePixel: 0 }
        : colors(s, over))}
      {...(s.insets ? { Text: "" } : label(s, over))}
      TextXAlignment={
        linked ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Center
      }
      Position={s.pos}
      Size={s.size}
      AutoButtonColor={false}
      Interactable={!s.disabled}
      Selectable={!s.disabled}
      Change={{
        GuiState: (n) => {
          const on =
            n.GuiState === Enum.GuiState.Hover ||
            n.GuiState === Enum.GuiState.Press;
          setOver(on);
          if (s.rim || held.getValue())
            hold(n.GuiState === Enum.GuiState.Press);
          hover(index, on);
        },
      }}
      Event={{
        Activated: () => {
          focus(index);
          choose(index);
        },
        SelectionGained: () => focus(index),
      }}
    >
      {s.insets && <PaddingFill s={s} over={over} />}
      {/* In Sibling mode even a ZIndex 0 fill paints over parent text. */}
      {s.insets && s.text !== "" && (
        <textlabel
          key="Caption"
          BackgroundTransparency={1}
          Size={UDim2.fromScale(1, 1)}
          {...label(s, over)}
          TextXAlignment={
            linked ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Center
          }
        />
      )}
      <Decor s={s} held={held} />
      {!linked && !nestedFocus && focused === index && (
        <uistroke
          ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
          key="FocusRing"
          BorderStrokePosition={Enum.BorderStrokePosition.Outer}
          BorderOffset={new UDim(0, s.keyRing?.offset ?? 0)}
          Color={s.keyRing?.color ?? focusRule?.ring?.color ?? s.base.fg}
          Thickness={s.keyRing?.width ?? focusRule?.ring?.width ?? 2}
          Transparency={s.keyRing?.fade ?? focusRule?.ring?.fade ?? 0.5}
        />
      )}
      {children !== undefined && (
        <Hot.Provider value={over}>{children}</Hot.Provider>
      )}
      {tip && <Hint s={tip} />}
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
