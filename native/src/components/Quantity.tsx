import React from "@rbxts/react";
import { colors, Decor, label, Region, Rule, Submit } from "./Selection";
import { PageActive, full } from "./shared";

export type Spec = {
  initial?: number;
  step: number;
  small?: number;
  large?: number;
  disabled: boolean;
  min?: number;
  max?: number;
  currency: boolean;
  sample?: string;
};
export type Timing = { delay: number; interval: number; sensitivity: number };
interface Model {
  spec: Spec;
  timing: Timing;
  box?: TextBox;
  value: number | undefined;
}
const Owner = React.createContext<Model[]>([]);
const Focus = React.createContext<(on: boolean) => void>(() => {});
const input = game.GetService("UserInputService");
const mouse = Enum.UserInputType.MouseButton1;
const touch = Enum.UserInputType.Touch;

function format(m: Model) {
  if (m.value === undefined) return "";
  const digits = m.spec.currency ? 2 : 3;
  const parts = string
    .format("%." + digits + "f", math.abs(m.value))
    .split(".");
  let whole = parts[0];
  for (let i = whole.size() - 3; i > 0; i -= 3)
    whole = whole.sub(1, i) + "," + whole.sub(i + 1);
  const fraction = m.spec.currency ? parts[1] : parts[1].gsub("0+$", "")[0];
  return (
    (m.value < 0 ? "-" : "") +
    (m.spec.currency ? "$" : "") +
    whole +
    (fraction !== "" ? "." + fraction : "")
  );
}
function write(m: Model, raw: number | undefined) {
  const { min, max, currency } = m.spec;
  const unit = currency ? 100 : 1000;
  if (raw === undefined) m.value = undefined;
  else if (raw === raw && math.abs(raw) < math.huge) {
    const safe = math.clamp(
      raw,
      min ?? -9007199254740991,
      max ?? 9007199254740991,
    );
    m.value = math.round(safe * unit) / unit;
  }
  if (m.box) m.box.Text = format(m);
}
function commit(m: Model) {
  const node = m.box;
  if (!node) return;
  const [cleaned] = node.Text.gsub("[$,%s]", "");
  const parsed = tonumber(cleaned);
  write(m, cleaned === "" ? undefined : (parsed ?? m.value));
}
function bump(m: Model, delta: number) {
  if (m.spec.disabled) return;
  const { step, large, small } = m.spec;
  const amount =
    input.IsKeyDown(Enum.KeyCode.LeftAlt) ||
    input.IsKeyDown(Enum.KeyCode.RightAlt)
      ? small!
      : input.IsKeyDown(Enum.KeyCode.LeftShift) ||
          input.IsKeyDown(Enum.KeyCode.RightShift)
        ? large!
        : step;
  write(m, m.value === undefined ? 0 : m.value + delta * amount);
}
export function QuantityScope({
  specs,
  timing,
  height,
  order,
  cap,
  children,
}: React.PropsWithChildren<{
  specs: Spec[];
  timing: Timing;
  order?: number;
  height: number;
  cap?: number;
}>) {
  const models = React.useMemo(
    () => specs.map<Model>((spec) => ({ spec, timing, value: spec.initial })),
    [],
  );
  return (
    <Owner.Provider value={models}>
      <frame
        BackgroundTransparency={1}
        Size={new UDim2(1, 0, 0, height)}
        LayoutOrder={order}
      >
        {cap !== undefined && (
          <uisizeconstraint MaxSize={new Vector2(cap, math.huge)} />
        )}
        {children}
      </frame>
    </Owner.Provider>
  );
}
type Props = { s: Rule; index: number };
export function QuantityGroup({
  s,
  focus,
  children,
}: React.PropsWithChildren<Props & { focus?: Rule }>) {
  const [active, setActive] = React.useState(false);
  return (
    <Focus.Provider value={setActive}>
      <Region
        name="number-field-group"
        s={active && focus ? { ...focus, pos: s.pos, size: s.size } : s}
      >
        {children}
      </Region>
    </Focus.Provider>
  );
}
export function QuantityInput({
  s,
  index,
  fieldFocus,
}: Props & { fieldFocus?: (index: number, on: boolean) => void }) {
  const left = fieldFocus !== undefined || s.alignLeft;
  const model = React.useContext(Owner)[index];
  const focus = React.useContext(Focus);
  const [active, setActive] = React.useState(false);
  const page = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active || !page) return;
    const connection = input.InputBegan.Connect((e) => {
      if (!model.box?.IsFocused()) return;
      const k = e.KeyCode;
      if (k === Enum.KeyCode.Up || k === Enum.KeyCode.Down) {
        commit(model);
        bump(model, k === Enum.KeyCode.Up ? 1 : -1);
      } else if (k === Enum.KeyCode.Home && model.spec.min !== undefined)
        write(model, model.spec.min);
      else if (k === Enum.KeyCode.End && model.spec.max !== undefined)
        write(model, model.spec.max);
    });
    return () => connection.Disconnect();
  }, [model, active, page]);
  const [empty, setEmpty] = React.useBinding(s.editor!.value === "");
  const ref = React.useCallback(
    (node: TextBox | undefined) => {
      model.box = node;
    },
    [model],
  );
  return (
    <textbox
      ref={ref}
      key="Number"
      {...colors(s)}
      {...label(s)}
      Size={s.size}
      Position={s.pos}
      TextXAlignment={
        left ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Center
      }
      Change={fieldFocus ? { Text: (n) => setEmpty(n.Text === "") } : undefined}
      TextTransparency={
        fieldFocus
          ? empty.map((blank) => (blank ? s.editor!.fade : s.base.ft))
          : s.base.ft
      }
      PlaceholderText={s.editor!.placeholder}
      PlaceholderColor3={s.editor!.hint}
      Text={s.editor!.value}
      ClearTextOnFocus={false}
      Interactable={!model.spec.disabled}
      TextEditable={!model.spec.disabled}
      Event={{
        Focused: () => {
          fieldFocus?.(index, true);
          focus(true);
          setActive(true);
        },
        FocusLost: () => {
          commit(model);
          fieldFocus?.(index, false);
          focus(false);
          setActive(false);
        },
      }}
    >
      {/* Match the native BuilderSans baseline used by Editor and Decor. */}
      <uipadding
        PaddingLeft={new UDim(0, left ? s.editor!.left : 0)}
        PaddingRight={new UDim(0, left ? s.editor!.right : 0)}
        PaddingTop={new UDim(0, -1)}
        PaddingBottom={new UDim(0, 1)}
      />
    </textbox>
  );
}

// Only listen globally during an active press. Releasing outside the control,
// switching pages or losing the window must stop both repeat and scrubbing.
function usePointer(m: Model, delta?: number) {
  const active = React.useContext(PageActive);
  const cleanup = React.useRef<() => void>();
  React.useEffect(() => () => cleanup.current?.(), [active, m]);
  return (_: TextButton, event: InputObject) => {
    const kind = event.UserInputType;
    if (!active || m.spec.disabled || (kind !== mouse && kind !== touch))
      return;
    cleanup.current?.();
    commit(m);
    let timer: thread | undefined;
    let moved = false;
    let x = event.Position.X;
    let accumulated = 0;
    if (delta !== undefined) {
      bump(m, delta);
      timer = task.delay(m.timing.delay, () => {
        while (true) {
          bump(m, delta);
          task.wait(m.timing.interval);
        }
      });
    }
    const motion =
      delta === undefined
        ? input.InputChanged.Connect((e) => {
            if (
              kind === touch
                ? e !== event
                : e.UserInputType !== Enum.UserInputType.MouseMovement
            )
              return;
            const dx = e.Position.X - x;
            x = e.Position.X;
            accumulated += dx;
            if (math.abs(accumulated) >= m.timing.sensitivity) {
              moved = true;
              accumulated = 0;
              bump(m, dx);
            }
          })
        : undefined;
    const ended = input.InputEnded.Connect((e) => {
      if (kind === touch ? e !== event : e.UserInputType !== mouse) return;
      cleanup.current?.();
      if (!moved) m.box?.CaptureFocus();
    });
    const blur = input.WindowFocusReleased.Connect(() => cleanup.current?.());
    cleanup.current = () => {
      if (timer) task.cancel(timer);
      motion?.Disconnect();
      ended.Disconnect();
      blur.Disconnect();
      cleanup.current = undefined;
    };
  };
}
export function QuantityButton({
  s,
  index,
  delta,
  children,
}: React.PropsWithChildren<Props & { delta: number }>) {
  const m = React.useContext(Owner)[index];
  const begin = usePointer(m, delta);
  const [over, hover] = React.useBinding(false);
  return (
    <textbutton
      key={delta > 0 ? "Plus" : "Minus"}
      {...colors(s, over)}
      Text=""
      AutoButtonColor={false}
      Interactable={!m.spec.disabled}
      Size={s.size}
      Position={s.pos}
      Event={{
        InputBegan: begin,
        Activated: (_, e) => {
          if (e.UserInputType !== mouse && e.UserInputType !== touch)
            bump(m, delta);
        },
      }}
      Change={{
        GuiState: (n) =>
          hover(
            n.GuiState === Enum.GuiState.Hover ||
              n.GuiState === Enum.GuiState.Press,
          ),
      }}
    >
      <Decor s={s} />
      {children}
    </textbutton>
  );
}
export function QuantityLabel({
  s,
  index,
  scrub,
  children,
}: React.PropsWithChildren<Props & { scrub?: boolean }>) {
  const m = React.useContext(Owner)[index];
  const begin = usePointer(m);
  return (
    <Region name="Label" s={s}>
      {children}
      <textbutton
        key={scrub ? "Scrub" : "Focus"}
        Text=""
        BackgroundTransparency={1}
        Size={full}
        Event={
          scrub
            ? { InputBegan: begin }
            : { Activated: () => m.box?.CaptureFocus() }
        }
      />
    </Region>
  );
}
export function QuantitySubmit(props: {
  prefix: string;
  idle: Rule;
  busy: Rule;
  spinner: Rule;
  delay: number;
  period: number;
}) {
  const m = React.useContext(Owner)[0];
  return (
    <Submit
      {...props}
      message={() => {
        commit(m);
        return m.value === undefined
          ? undefined
          : props.prefix + tostring(m.value);
      }}
    />
  );
}
