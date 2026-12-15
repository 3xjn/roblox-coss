import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { AnchoredSurface } from "./AnchoredSurface";
import { FieldScope, useFieldFocus } from "./Editor";
import { QuantityScope, QuantityInput, Spec, Timing } from "./Quantity";
import { Rule, Decor, colors, label, Hot, Glyph } from "./Selection";
import { full, PageActive } from "./shared";
const input = game.GetService("UserInputService");
type MenuSpec = {
  onSelect?: () => void;
  gap: number;
  align: string;
  offset?: number;
  labels: string[];
  hrefs?: string[];
  initial?: boolean[];
  radio?: boolean;
  disabled: boolean[];
  selectable?: boolean[];
  radios?: boolean[];

  inset?: number;
  context: boolean;
  hover?: number;
};
type Anchor = { node: TextButton; point?: Vector2 };
type Props = {
  order?: number;
  root: Rule;
  editors?: boolean;
  render: (i: number) => React.ReactNode;
  popover?: {
    choose?: (index: number) => void;
    align?: "start" | "end";
    offset?: number;
    gap: number;
    margin: number;
    panel: Rule;
    render: (close: () => void) => React.ReactNode;
  };
  spec?: MenuSpec;
  submenus?: ChildPanel[];
  panel?: Rule;
  popup?: (i: number) => React.ReactNode;
  numbers?: Spec[];
  timing?: Timing;
};
export const LinkHandler = React.createContext<(href: string) => void>((href) =>
  warn("No navigation handler for " + href),
);
export function InlineLink({
  s,
  href,
  underline,
}: {
  s: Rule;
  href: string;
  underline: boolean;
}) {
  const follow = React.useContext(LinkHandler);
  const [over, hover] = React.useBinding(false);
  const [escaped] = s.text.gsub("&", "&amp;")[0].gsub("<", "&lt;");
  return (
    <textbutton
      {...colors(s)}
      {...label(s)}
      AutoButtonColor={false}
      Position={s.pos}
      Size={s.size}
      RichText={underline}
      Text={
        underline
          ? over.map((on) => (on ? "<u>" + escaped + "</u>" : escaped))
          : s.text
      }
      Event={{
        Activated: () => follow(href),
        MouseEnter: () => hover(true),
        MouseLeave: () => hover(false),
      }}
    />
  );
}

type TrailLayout = NonNullable<Rule["trail"]>[number];
const Line = React.createContext<React.Binding<TrailLayout>>(undefined!);
function Trail({
  layouts,
  children,
}: React.PropsWithChildren<{ layouts: TrailLayout[] }>) {
  const [width, resize] = React.useBinding(layouts[0].width);
  const line = width.map(
    (w) => layouts.find((v) => v.width <= w) ?? layouts[layouts.size() - 1],
  );
  return (
    <frame
      key="Trail"
      BackgroundTransparency={1}
      Size={line.map((v) => new UDim2(1, 0, 0, v.height))}
      ref={(node) => {
        if (node) resize(node.AbsoluteSize.X);
      }}
      Change={{
        AbsoluteSize: (n) => {
          if (width.getValue() !== n.AbsoluteSize.X) resize(n.AbsoluteSize.X);
        },
      }}
    >
      <Line.Provider value={line}>{children}</Line.Provider>
    </frame>
  );
}
export function Crumb({ s, index, children }: React.PropsWithChildren<Cell>) {
  const line = React.useContext(Line);
  const position = line.map((v) => {
    const [x, y] = v.points[index];
    return UDim2.fromOffset(x, y);
  });
  const box = { ...colors(s), Size: s.size, Position: position };
  return s.text !== "" ? (
    <textlabel key={"Crumb" + (index + 1)} {...box} {...label(s)} />
  ) : (
    <frame key={"Crumb" + (index + 1)} {...box}>
      {children}
    </frame>
  );
}
type Cell = {
  href?: string;
  s: Rule;
  name: string;
  index: number;
  disabled?: boolean;
};
const Group = React.createContext<{
  hovered: React.Binding<number>;
  hover: (index: number) => void;
  open: (a: Anchor) => void;
  triggers?: Map<TextButton, number>;
  delay?: number;
}>(undefined!);
const Menu = React.createContext<{
  cursor: React.Binding<number>;
  highlight: (index: number) => void;
  changed: React.Binding<boolean[]>;
  cancel: () => void;
  activate: (index: number) => void;
}>(undefined!);

export function Joined({
  root,
  order,
  editors,
  numbers,
  timing,
  popover,
  spec,
  submenus,
  panel,
  popup,
  render,
}: Props) {
  const [hovered, hover] = React.useBinding(-1);
  const [anchor, show] = React.useState<Anchor>();
  const dismiss = React.useCallback(() => show(undefined), []);
  const triggers = React.useMemo(
    () => (popover?.choose ? new Map<TextButton, number>() : undefined),
    [popover?.choose],
  );
  function open(a: Anchor) {
    const index = triggers?.get(a.node);
    if (index !== undefined) popover?.choose?.(index);
    show(a);
  }
  // A shared handle switches payloads in one click, even while the backdrop
  // owns input. Other controls behind it must never receive that click.
  function outside(_: TextButton, event: InputObject) {
    if (triggers)
      for (const [button] of triggers) {
        if (button === anchor?.node || !button.Interactable) continue;
        const pos = button.AbsolutePosition;
        const delta = new Vector2(event.Position.X, event.Position.Y).sub(pos);
        if (
          delta.X >= 0 &&
          delta.Y >= 0 &&
          delta.X < button.AbsoluteSize.X &&
          delta.Y < button.AbsoluteSize.Y
        ) {
          open({ node: button });
          return;
        }
      }
    dismiss();
  }
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) {
      show(undefined);
      hover(-1);
    }
  }, [active]);
  const height = root.minHeight ?? root.size.Y.Offset;
  const autoHeight = root.trail !== undefined || root.minHeight !== undefined;
  const body = editors ? (
    <FieldScope height={height} plan="plain" render={render} />
  ) : (
    render(0)
  );
  return (
    <frame
      LayoutOrder={order}
      BackgroundTransparency={1}
      AutomaticSize={
        autoHeight ? Enum.AutomaticSize.Y : Enum.AutomaticSize.None
      }
      Size={new UDim2(1, 0, 0, autoHeight ? 0 : height)}
    >
      {root.capWidth !== undefined && (
        <uisizeconstraint
          MinSize={new Vector2(math.round(root.minWidth ?? 0), 0)}
          MaxSize={new Vector2(math.round(root.capWidth), math.huge)}
        />
      )}
      <Group.Provider
        value={{ hovered, hover, open, triggers, delay: spec?.hover }}
      >
        {root.trail ? (
          <Trail layouts={root.trail}>{body}</Trail>
        ) : numbers ? (
          <QuantityScope height={height} specs={numbers} timing={timing!}>
            {body}
          </QuantityScope>
        ) : (
          body
        )}
      </Group.Provider>
      {anchor && active && popover && (
        <AnchoredSurface
          name="CossOverlay"
          anchor={anchor.node}
          align={triggers ? "center" : (popover.align ?? "end")}
          alignOffset={popover.offset}
          outside={triggers ? outside : undefined}
          flipAlign={!triggers}
          gap={popover.gap}
          margin={popover.margin}
          height={popover.panel.size.Y.Offset}
          surface={popover.panel}
          dismiss={dismiss}
        >
          {/* Shared payloads have different child structures. Remount only
              the content when the anchor changes, retaining the portal. */}
          <React.Fragment key={anchor.node.Name}>
            {popover.render(dismiss)}
          </React.Fragment>
        </AnchoredSurface>
      )}
      {anchor && active && !popover && (
        <Popup
          spec={spec!}
          submenus={submenus}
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
export function JoinedToggle(
  props: React.PropsWithChildren<Cell & { pressedIcon: Rule }>,
) {
  const [pressed, toggle] = React.useState(false);
  return (
    <JoinedButton
      s={props.s}
      index={props.index}
      name={props.name}
      disabled={props.disabled}
      onActivate={() => toggle((v) => !v)}
    >
      {pressed ? <Glyph s={props.pressedIcon} /> : props.children}
    </JoinedButton>
  );
}
export function JoinedButton({
  onActivate,
  href,
  s,
  name,
  index,
  disabled,
  children,
}: React.PropsWithChildren<Cell & { onActivate?: () => void }>) {
  const follow = React.useContext(LinkHandler);
  const { hovered, hover, open, delay, triggers } = React.useContext(Group);
  const active = React.useContext(PageActive);
  const timer = React.useRef<thread>();
  function cancel() {
    if (timer.current) {
      task.cancel(timer.current);
      timer.current = undefined;
    }
  }
  React.useEffect(() => cancel, [active]);
  const ref = React.useCallback(
    (button: TextButton | undefined) => {
      if (!triggers) return;
      if (button) triggers.set(button, index);
      else
        for (const [old, id] of triggers)
          if (id === index) triggers.delete(old);
    },
    [index, triggers],
  );
  const trigger = name === "menu-trigger" || name === "popover-trigger";
  const context = name === "context-menu-trigger";
  const over = hovered.map((v) => v === index);
  return (
    <textbutton
      ref={triggers ? ref : undefined}
      key={
        triggers
          ? "Trigger" + (index + 1)
          : trigger || context
            ? "Trigger"
            : "Button" + (index + 1)
      }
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
        Activated: href
          ? () => follow(href)
          : trigger
            ? (n) => {
                cancel();
                open({ node: n });
              }
            : onActivate,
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
export function MenuRow({
  s,
  index,
  disabled,
  children,
}: React.PropsWithChildren<Cell>) {
  const { cursor, highlight, activate, cancel } = React.useContext(Menu);
  const over = cursor.map((v) => v === index);
  return (
    <textbutton
      key={"Item" + (index + 1)}
      Interactable={!disabled}
      {...colors(s, over)}
      {...label(s, over)}
      AutoButtonColor={false}
      TextXAlignment={Enum.TextXAlignment.Left}
      Size={s.size}
      Position={s.pos}
      Event={{
        MouseEnter: () => highlight(index),
        MouseLeave: () => {
          if (cursor.getValue() === index) cancel();
        },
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
type ChildPanel = {
  spec: MenuSpec;
  panel: Rule;
  render: (i: number) => React.ReactNode;
};
function Surface({
  spec,
  panel,
  close,
  children,
  x,
  y,
  submenus,
  depth = 0,
  keyboard,
  back,
}: React.PropsWithChildren<{
  spec: MenuSpec;
  panel: Rule;
  close: () => void;
  x: number;
  y: number;
  submenus?: ChildPanel[];
  depth?: number;
  keyboard?: boolean;
  back?: () => void;
}>) {
  const [cursor, highlight] = React.useBinding(keyboard ? 0 : -1);
  const [changed, setChanged] = React.useBinding<boolean[]>([]);
  // undefined means closed. A pointer opens without preselecting a row.
  const [child, expand] = React.useState<boolean>();
  const timer = React.useRef<thread>();
  const follow = React.useContext(LinkHandler);
  const branch = panel.branch;
  const childPanel = submenus?.[depth];
  const cancel = () => {
    if (timer.current) {
      task.cancel(timer.current);
      timer.current = undefined;
    }
  };
  React.useEffect(() => cancel, []);
  function hover(index: number) {
    if (spec.disabled[index]) return;
    cancel();
    highlight(index);
    if (index === branch?.index) {
      if (child === undefined)
        timer.current = task.delay(branch!.delay, () => {
          timer.current = undefined;
          expand(false);
        });
    } else if (child !== undefined) expand(undefined);
  }
  function activate(index: number) {
    cancel();
    if (spec.disabled[index]) return;
    if (index === branch?.index) {
      highlight(index);
      expand(true);
      return;
    }
    const initial = spec.initial;
    if (!initial || !spec.selectable![index]) {
      close();
      spec.onSelect?.();
      const href = spec.hrefs?.[index];
      if (href !== undefined && href !== "") follow(href);
      return;
    }
    const prev = changed.getValue();
    setChanged(
      initial.map((checked, i) =>
        spec.radios![index] && spec.radios![i]
          ? (i === index) !== checked
          : i === index
            ? !prev[i]
            : (prev[i] ?? false),
      ),
    );
  }
  React.useLayoutEffect(() => {
    if (child !== undefined) return;
    let prefix = "",
      last = 0;
    const count = spec.labels.size();
    const key = input.InputBegan.Connect((e) => {
      const code = e.KeyCode;
      const i = cursor.getValue();
      if (
        e.UserInputType !== Enum.UserInputType.Keyboard &&
        e.KeyCode === Enum.KeyCode.Unknown
      )
        return;
      cancel();
      if (code === Enum.KeyCode.Tab) return close();
      if (code === Enum.KeyCode.Escape || code === Enum.KeyCode.ButtonB)
        return (back ?? close)();
      if (code === Enum.KeyCode.Left || code === Enum.KeyCode.DPadLeft)
        return back?.();
      if (code === Enum.KeyCode.Right || code === Enum.KeyCode.DPadRight) {
        if (i === branch?.index) activate(i);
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
    return () => key.Disconnect();
  }, [child, spec]);
  let nested: React.ReactNode;
  if (childPanel && branch && child !== undefined) {
    const screen = game.GetService("Workspace").CurrentCamera!.ViewportSize;
    const w = childPanel.panel.size.X.Offset,
      h = childPanel.panel.size.Y.Offset;
    const left = x + branch.x;
    const right = left + branch.width + childPanel.spec.gap;
    const top = y + branch.y;
    const below = top + childPanel.spec.inset!;
    const cx =
      right + w <= screen.X - 5 ? right : left - w - childPanel.spec.gap;
    const cy =
      below + h <= screen.Y - 5
        ? below
        : top + branch.height - h - childPanel.spec.inset!;
    nested = (
      <Surface
        x={math.round(math.clamp(cx, 5, math.max(5, screen.X - w - 5)))}
        y={math.round(math.clamp(cy, 5, math.max(5, screen.Y - h - 5)))}
        spec={childPanel.spec}
        panel={childPanel.panel}
        depth={depth + 1}
        keyboard={child}
        close={close}
        submenus={submenus}
        back={() => expand(undefined)}
      >
        {childPanel.render(0)}
      </Surface>
    );
  }
  return (
    <>
      <textbutton
        key={depth === 0 ? "Surface" : "Submenu" + depth}
        Text=""
        AutoButtonColor={false}
        {...colors(panel)}
        Size={panel.size}
        Position={UDim2.fromOffset(x, y)}
        ZIndex={2 + depth}
      >
        <Decor s={panel} />
        <Menu.Provider
          value={{ cursor, highlight: hover, changed, activate, cancel }}
        >
          {children}
        </Menu.Provider>
      </textbutton>
      {nested}
    </>
  );
}
function Popup({
  submenus,
  anchor,
  spec,
  panel,
  close,
  children,
}: React.PropsWithChildren<{
  submenus?: ChildPanel[];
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
    p.X + (size.X - width) * ratio + (spec.offset ?? 0),
    5,
    math.max(5, screen.X - width - 5),
  );
  const below = p.Y + size.Y + spec.gap;
  const y =
    below + height <= screen.Y - 5
      ? below
      : math.max(5, p.Y - height - spec.gap);
  React.useLayoutEffect(() => {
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
      <Surface
        x={math.round(x)}
        y={math.round(y)}
        spec={spec}
        panel={panel}
        close={close}
        submenus={submenus}
      >
        {children}
      </Surface>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
