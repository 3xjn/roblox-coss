import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { FieldScope, useFieldFocus } from "./Editor";
import { QuantityScope, QuantityInput, Spec, Timing } from "./Quantity";
import { Rule, Decor, colors, label, Hot } from "./Selection";
import { full, PageActive } from "./shared";
const input = game.GetService("UserInputService");
type MenuSpec = {
  gap: number;
  align: string;
  labels: string[];
  initial?: boolean[];
  radio?: boolean;
  context: boolean;
  hover?: number;
};
type Anchor = { node: TextButton; point?: Vector2 };
type Props = {
  order?: number;
  root: Rule;
  editors?: boolean;
  render: (i: number) => React.ReactNode;
  spec?: MenuSpec;
  panel?: Rule;
  popup?: (i: number) => React.ReactNode;
  numbers?: Spec[];
  timing?: Timing;
};
type Cell = { s: Rule; name: string; index: number; disabled?: boolean };
const Group = React.createContext<{
  hovered: React.Binding<number>;
  hover: (index: number) => void;
  open: (a: Anchor) => void;
  delay?: number;
}>(undefined!);
const Menu = React.createContext<{
  cursor: React.Binding<number>;
  highlight: (index: number) => void;
  changed: React.Binding<boolean[]>;
  activate: (index: number) => void;
}>(undefined!);

export function Joined({
  root,
  order,
  editors,
  numbers,
  timing,
  spec,
  panel,
  popup,
  render,
}: Props) {
  const [hovered, hover] = React.useBinding(-1);
  const [anchor, show] = React.useState<Anchor>();
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) {
      show(undefined);
      hover(-1);
    }
  }, [active]);
  const height = root.size.Y.Offset;
  const body = editors ? (
    <FieldScope height={height} plan="plain" render={render} />
  ) : (
    render(0)
  );
  return (
    <frame
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={new UDim2(1, 0, 0, height)}
    >
      <uisizeconstraint
        MaxSize={new Vector2(math.round(root.capWidth!), math.huge)}
      />
      <Group.Provider
        value={{ hovered, hover, open: show, delay: spec?.hover }}
      >
        {numbers ? (
          <QuantityScope height={height} specs={numbers} timing={timing!}>
            {body}
          </QuantityScope>
        ) : (
          body
        )}
      </Group.Provider>
      {anchor && active && (
        <Popup
          spec={spec!}
          panel={panel!}
          anchor={anchor}
          close={() => show(undefined)}
        >
          {popup!(0)}
        </Popup>
      )}
    </frame>
  );
}
export function JoinedNumber({ index, s }: Cell) {
  const focus = useFieldFocus();
  return <QuantityInput index={index} s={s} fieldFocus={focus} />;
}
export function JoinedLine({ s, name }: { s: Rule; name: string }) {
  const { hovered } = React.useContext(Group);
  const paint = hovered.map((i) => s.overlays![i + 1]);
  return (
    <frame
      key={name}
      {...colors(s)}
      ZIndex={math.max(1, s.z)}
      Position={s.pos}
      Size={s.size}
    >
      <frame
        key="Before"
        Size={full}
        BorderSizePixel={0}
        BackgroundColor3={paint.map((v) => v.color)}
        BackgroundTransparency={paint.map((v) => v.fade)}
      />
    </frame>
  );
}
export function JoinedButton({
  s,
  name,
  index,
  disabled,
  children,
}: React.PropsWithChildren<Cell>) {
  const { hovered, hover, open, delay } = React.useContext(Group);
  const active = React.useContext(PageActive);
  const timer = React.useRef<thread>();
  function cancel() {
    if (timer.current) {
      task.cancel(timer.current);
      timer.current = undefined;
    }
  }
  React.useEffect(() => cancel, [active]);
  const trigger = name === "menu-trigger";
  const context = name === "context-menu-trigger";
  const over = hovered.map((v) => v === index);
  return (
    <textbutton
      key={trigger || context ? "Trigger" : "Button" + (index + 1)}
      {...colors(s, over)}
      {...label(s, over)}
      AutoButtonColor={false}
      Size={s.size}
      Position={s.pos}
      Interactable={!disabled}
      Event={{
        MouseEnter: (n) => {
          if (disabled || !active) return;
          hover(index);
          if (trigger && delay !== undefined) {
            cancel();
            timer.current = task.delay(delay, () => {
              timer.current = undefined;
              open({ node: n });
            });
          }
        },
        MouseLeave: () => {
          cancel();
          if (hovered.getValue() === index) hover(-1);
        },
        Activated: trigger
          ? (n) => {
              cancel();
              open({ node: n });
            }
          : undefined,
        MouseButton2Click: context
          ? (n) => open({ node: n, point: input.GetMouseLocation() })
          : undefined,
      }}
    >
      <Decor s={s} />
      <Hot.Provider value={over}>{children}</Hot.Provider>
    </textbutton>
  );
}
export function MenuIndicator({
  index,
  changed,
  children,
}: React.PropsWithChildren<{ index: number; changed: boolean }>) {
  const menu = React.useContext(Menu);
  return (
    <frame
      key={changed ? "Alternate" : "Default"}
      BackgroundTransparency={1}
      Size={full}
      Visible={menu.changed.map((flags) => (flags[index] ?? false) === changed)}
    >
      {children}
    </frame>
  );
}
export function MenuRow({ s, index, children }: React.PropsWithChildren<Cell>) {
  const { cursor, highlight, activate } = React.useContext(Menu);
  const over = cursor.map((v) => v === index);
  return (
    <textbutton
      key={"Item" + (index + 1)}
      {...colors(s, over)}
      {...label(s, over)}
      AutoButtonColor={false}
      TextXAlignment={Enum.TextXAlignment.Left}
      Size={s.size}
      Position={s.pos}
      Event={{
        MouseEnter: () => highlight(index),
        MouseMoved: () => {
          if (cursor.getValue() !== index) highlight(index);
        },
        Activated: () => activate(index),
      }}
    >
      <Decor s={s} />
      <Hot.Provider value={over}>{children}</Hot.Provider>
    </textbutton>
  );
}
function Popup({
  anchor,
  spec,
  panel,
  close,
  children,
}: React.PropsWithChildren<{
  anchor: Anchor;
  spec: MenuSpec;
  panel: Rule;
  close: () => void;
}>) {
  const { node, point } = anchor;
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const origin = node.AbsolutePosition.add(inset);
  const p = point ?? origin;
  const size = point ? Vector2.zero : node.AbsoluteSize;
  const width = panel.size.X.Offset;
  const height = panel.size.Y.Offset;
  const screen = camera.ViewportSize;
  const ratio = spec.align === "end" ? 1 : spec.align === "start" ? 0 : 0.5;
  const x = math.clamp(
    p.X + (size.X - width) * ratio,
    5,
    math.max(5, screen.X - width - 5),
  );
  const below = p.Y + size.Y + spec.gap;
  const y =
    below + height <= screen.Y - 5
      ? below
      : math.max(5, p.Y - height - spec.gap);
  const [cursor, highlight] = React.useBinding(-1);
  const [changed, setChanged] = React.useBinding<boolean[]>([]);
  function activate(index: number) {
    const initial = spec.initial;
    if (!initial) return close();
    const prev = changed.getValue();
    setChanged(
      initial.map((checked, i) =>
        spec.radio
          ? (i === index) !== checked
          : i === index
            ? !prev[i]
            : (prev[i] ?? false),
      ),
    );
  }
  React.useLayoutEffect(() => {
    let prefix = "",
      last = 0;
    const count = spec.labels.size();
    const key = input.InputBegan.Connect((e) => {
      const code = e.KeyCode;
      const i = cursor.getValue();
      if (
        code === Enum.KeyCode.Escape ||
        code === Enum.KeyCode.ButtonB ||
        code === Enum.KeyCode.Tab
      ) {
        close();
        return;
      }
      if (
        code === Enum.KeyCode.Return ||
        code === Enum.KeyCode.Space ||
        code === Enum.KeyCode.ButtonA
      ) {
        if (i >= 0) activate(i);
        return;
      }
      if (code === Enum.KeyCode.Up || code === Enum.KeyCode.DPadUp)
        highlight(i <= 0 ? count - 1 : i - 1);
      else if (code === Enum.KeyCode.Down || code === Enum.KeyCode.DPadDown)
        highlight((i + 1) % count);
      else if (code === Enum.KeyCode.Home) highlight(0);
      else if (code === Enum.KeyCode.End) highlight(count - 1);
      else if (code.Name.size() === 1) {
        const now = os.clock();
        prefix = (now - last < 0.5 ? prefix : "") + code.Name.lower();
        last = now;
        for (let j = 1; j <= count; j++) {
          const k = (i + j) % count;
          if (spec.labels[k].lower().sub(1, prefix.size()) === prefix) {
            highlight(k);
            break;
          }
        }
      }
    });
    const moved = node
      .GetPropertyChangedSignal("AbsolutePosition")
      .Connect(close);
    const resized = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(close);
    const blur = input.WindowFocusReleased.Connect(close);
    const motion =
      spec.hover !== undefined
        ? input.InputChanged.Connect((e) => {
            if (e.UserInputType !== Enum.UserInputType.MouseMovement) return;
            const v = input.GetMouseLocation();
            const inTrigger =
              v.X >= origin.X &&
              v.X <= origin.X + size.X &&
              v.Y >= origin.Y - spec.gap &&
              v.Y <= origin.Y + size.Y + spec.gap;
            const inPopup =
              v.X >= x &&
              v.X <= x + width &&
              v.Y >= y - spec.gap &&
              v.Y <= y + height + spec.gap;
            if (!inTrigger && !inPopup) close();
          })
        : undefined;
    return () => {
      key.Disconnect();
      moved.Disconnect();
      resized.Disconnect();
      blur.Disconnect();
      motion?.Disconnect();
    };
  }, [anchor]);
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      <textbutton
        key="Outside"
        Text=""
        Size={full}
        BackgroundTransparency={1}
        AutoButtonColor={false}
        Event={{ Activated: close, MouseButton2Click: close }}
      />
      <textbutton
        key="Surface"
        Text=""
        AutoButtonColor={false}
        {...colors(panel)}
        Size={panel.size}
        Position={UDim2.fromOffset(x, y)}
        ZIndex={2}
      >
        <Decor s={panel} />
        <Menu.Provider value={{ cursor, highlight, changed, activate }}>
          {children}
        </Menu.Provider>
      </textbutton>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
