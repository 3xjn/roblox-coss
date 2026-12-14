import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  Edges,
  PageActive,
  fill,
  full,
  useButtonPaint,
  useMotion,
  useTextWidth,
} from "./shared";
import type { Theme } from "./shared";
import type { Action as Command } from "./Parts";

type Rule = Theme["particles"][number];
const Hover = React.createContext<React.Binding<boolean> | undefined>(
  undefined,
);

export function Inline({
  s,
  name,
  text,
  children,
}: React.PropsWithChildren<ElementProps & { text: string }>) {
  const hot = React.useContext(Hover);
  const box = s.inline!;
  const position =
    hot && box.position !== box.hover
      ? hot.map((on) => (on ? box.hover : box.position))
      : box.position;
  const size = UDim2.fromOffset(math.round(s.width), math.round(s.height));
  if (text !== "")
    return (
      <textlabel
        key={name}
        LayoutOrder={s.order}
        {...s.surface}
        {...s.label}
        Size={size}
        Position={position}
        Text={text}
        TextXAlignment={s.textAlign ?? Enum.TextXAlignment.Center}
      >
        <Edges style={s} />
      </textlabel>
    );
  if (box.runs.size() > 0)
    return (
      <frame
        key={name}
        LayoutOrder={s.order}
        Size={size}
        Position={position}
        BackgroundTransparency={1}
      >
        <Graphic name="Icon" s={s} runs={box.runs} />
      </frame>
    );
  return (
    <frame
      key={name}
      LayoutOrder={s.order}
      {...s.surface}
      Size={size}
      Position={position}
    >
      <Edges style={s} />
      {children}
    </frame>
  );
}

export function Control({
  s,
  hover,
  press,
  text,
  button,
  disabled,
  children,
}: {
  children?: React.ReactNode;
  s: Rule;
  hover: Rule;
  press: Rule;
  text: string;
  button: boolean;
  disabled: boolean;
  name: string;
}) {
  const [state, set] = React.useBinding<Rule>(s);
  React.useLayoutEffect(() => set(s), [s]);
  const size = UDim2.fromOffset(math.round(s.width), s.height);
  if (!button)
    return (
      <textlabel {...s.surface} {...s.label} Size={size} Text={text}>
        <Edges style={s} />
        {children}
      </textlabel>
    );
  return (
    <textbutton
      {...s.surface}
      {...s.label}
      Size={size}
      Text={text}
      AutoButtonColor={false}
      Interactable={!disabled}
      Change={{
        GuiState: (n) =>
          set(
            disabled
              ? s
              : n.GuiState === Enum.GuiState.Press
                ? press
                : n.GuiState === Enum.GuiState.Hover
                  ? hover
                  : s,
          ),
      }}
      BackgroundColor3={state.map((r) => r.surface.BackgroundColor3)}
      BackgroundTransparency={state.map(
        (r) => 1 - (1 - r.surface.BackgroundTransparency) * r.opacity,
      )}
      TextColor3={state.map((r) => r.label.TextColor3)}
      TextTransparency={state.map(
        (r) => 1 - (1 - r.label.TextTransparency) * r.opacity,
      )}
    >
      <uicorner CornerRadius={s.corner} />
      {children !== undefined && (
        <Hover.Provider value={state.map((r) => r !== s)}>
          {children}
        </Hover.Provider>
      )}
      {s.stroke.Thickness > 0 && (
        <uistroke
          {...s.stroke}
          Color={state.map((r) => r.stroke.Color)}
          Transparency={state.map(
            (r) => 1 - (1 - r.stroke.Transparency) * r.opacity,
          )}
          ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
          BorderStrokePosition={Enum.BorderStrokePosition.Inner}
        />
      )}
    </textbutton>
  );
}
interface ElementProps {
  s: Rule;
  name: string;
}
export interface Options {
  label: string;
  title: string;
  description: string;
  confirm?: Command;
}

function BorderRule({ s }: { s: Rule }) {
  const edge = s.edge;
  if (!edge) return <></>;
  return (
    <frame
      key="Rule"
      Size={edge.size}
      Position={edge.position}
      AnchorPoint={new Vector2(edge.position.X.Scale, edge.position.Y.Scale)}
      BorderSizePixel={0}
      BackgroundTransparency={s.stroke.Transparency}
      BackgroundColor3={s.stroke.Color}
    />
  );
}

export function Panel({
  s,
  name,
  children,
}: React.PropsWithChildren<ElementProps>) {
  return (
    <frame
      key={name}
      {...s.surface}
      LayoutOrder={s.order}
      Size={
        new UDim2(
          s.stretch ? fill : new UDim(0, math.round(s.width)),
          new UDim(0, 0),
        )
      }
      AutomaticSize={Enum.AutomaticSize.Y}
    >
      <uicorner
        TopLeftRadius={s.corner}
        TopRightRadius={s.corner}
        BottomLeftRadius={s.bottomRadius}
        BottomRightRadius={s.bottomRadius}
      />
      <BorderRule s={s} />
      <frame
        key="Flow"
        Size={new UDim2(1, 0, 0, 0)}
        BackgroundTransparency={1}
        AutomaticSize={Enum.AutomaticSize.Y}
      >
        <uipadding {...s.padding} />
        <uilistlayout {...s.layout} />
        {children}
      </frame>
    </frame>
  );
}

// Width thresholds and UTF-8 byte offsets come from Chromium. Reflow only
// when a resize crosses a threshold. Roblox auto-height drops the last line
// of some long wrapped labels with non-default leading.
export function Paragraph({ s, name, text }: ElementProps & { text: string }) {
  const rows = s.breaks!;
  const [layout, setLayout] = React.useBinding(rows[0]);
  const measure = React.useRef<Frame>();
  function reflow(node: Frame) {
    const width = node.AbsoluteSize.X;
    if (width <= 0) return;
    let lo = 0,
      hi = rows.size();
    while (lo + 1 < hi) {
      const mid = math.floor((lo + hi) / 2);
      if (rows[mid][0] <= width) lo = mid;
      else hi = mid;
    }
    if (layout.getValue() !== rows[lo]) setLayout(rows[lo]);
  }
  React.useLayoutEffect(() => {
    if (measure.current) reflow(measure.current);
  }, [rows]);
  return (
    <frame
      key={name}
      ref={measure}
      {...s.surface}
      LayoutOrder={s.order}
      Change={{ AbsoluteSize: reflow }}
      Size={layout.map((row) => new UDim2(1, 0, 0, row[1]))}
    >
      <textlabel
        key="Text"
        {...s.label}
        BackgroundTransparency={1}
        Size={full}
        TextXAlignment={s.textAlign ?? Enum.TextXAlignment.Left}
        TextYAlignment={Enum.TextYAlignment.Top}
        Position={UDim2.fromOffset(
          0,
          math.round((s.line - s.label.TextSize) / 2) - 1,
        )}
        LineHeight={s.line / s.label.TextSize}
        Text={layout.map((row) => {
          const lines = new Array<string>();
          let start = 1;
          for (let i = 2; i < row.size(); i++) {
            lines.push(text.sub(start, row[i] - 1));
            start = row[i] + 1;
          }
          lines.push(text.sub(start));
          return lines.join("\n");
        })}
      />
    </frame>
  );
}

export function Label({ s, name, text }: ElementProps & { text: string }) {
  // Roblox inserts leading between lines. CSS includes it on the first line too.
  const [lines, setLines] = React.useBinding(
    math.max(1, math.round(s.height / s.line)),
  );
  return (
    <frame
      key={name}
      {...s.surface}
      LayoutOrder={s.order}
      Size={lines.map(
        (n) =>
          new UDim2(
            s.stretch ? fill : new UDim(0, math.ceil(s.width)),
            new UDim(0, n * s.line),
          ),
      )}
      AutomaticSize={Enum.AutomaticSize.Y}
    >
      <textlabel
        key="Text"
        {...s.label}
        BackgroundTransparency={1}
        Size={new UDim2(1, 0, 0, 0)}
        AutomaticSize={Enum.AutomaticSize.Y}
        AnchorPoint={new Vector2(0, 0.5)}
        Position={UDim2.fromScale(0, 0.5)}
        LineHeight={s.line / s.label.TextSize}
        Change={{
          TextBounds: (node) => {
            const count = math.max(
              1,
              1 + math.round((node.TextBounds.Y - node.TextSize) / s.line),
            );
            if (lines.getValue() !== count) setLines(count);
          },
        }}
        TextXAlignment={s.textAlign ?? Enum.TextXAlignment.Left}
        TextWrapped={s.stretch}
        Text={text}
      />
    </frame>
  );
}

interface ButtonProps extends ElementProps {
  children?: React.ReactNode;
  hover: Rule;
  text: string;
  dismiss: () => void;
  options?: Options;
  primary?: boolean;
  override?: string;
}
export function Action({
  s,
  hover,
  text,
  dismiss,
  options,
  primary,
  override,
  children,
  name,
}: ButtonProps) {
  const { hot, paint } = useButtonPaint(s, hover);
  const confirm = primary ? options?.confirm : undefined;
  const content =
    override ??
    confirm?.label ??
    (options && !options.confirm ? "Close" : text);
  const width = useTextWidth(content, s, content !== text);
  if (primary && options && !confirm) return <></>;
  return (
    <textbutton
      key={s.floating ? name : text}
      Position={s.floating}
      AnchorPoint={s.floating ? new Vector2(1, 0) : undefined}
      {...s.surface}
      {...s.label}
      {...paint}
      LayoutOrder={s.order}
      Size={
        new UDim2(
          s.stretch
            ? fill
            : new UDim(
                0,
                math.round(content === text ? s.width : (width ?? s.width)),
              ),
          new UDim(0, s.height),
        )
      }
      AutoButtonColor={false}
      Text={content}
      Interactable={!confirm?.disabled}
      Event={{
        Activated: () => {
          dismiss();
          confirm?.run();
        },
      }}
    >
      <Edges style={s} hot={hot} />
      {children}
    </textbutton>
  );
}

export function TriggerList({
  s,
  children,
}: React.PropsWithChildren<{ s: Rule }>) {
  return (
    <frame
      key="Triggers"
      {...s.surface}
      Size={new UDim2(1, 0, 0, 0)}
      AutomaticSize={Enum.AutomaticSize.Y}
    >
      <uilistlayout {...s.layout} Wraps />
      {children}
    </frame>
  );
}

// The CSS scroll area takes the space left between the header and footer.
export function ScrollPanel({
  order,
  children,
}: React.PropsWithChildren<{ order: number }>) {
  return (
    <scrollingframe
      key="Panel"
      LayoutOrder={order}
      BackgroundTransparency={1}
      BorderSizePixel={0}
      Size={new UDim2(1, 0, 0, 0)}
      CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}
      ScrollingDirection={Enum.ScrollingDirection.Y}
      ScrollBarThickness={4}
    >
      <uiflexitem FlexMode={Enum.UIFlexMode.Grow} />
      {children}
    </scrollingframe>
  );
}

interface ModalProps extends ElementProps {
  dismissOutside?: boolean;
  floating?: (dismiss: () => void) => React.ReactNode;
  hover: Rule;
  label: string;
  override?: string;
  backdrop: Rule;
  viewport: Rule;
  popup: Rule;
  render: (dismiss: () => void) => React.ReactNode;
}

function Surface({
  backdrop,
  viewport,
  popup,
  render,
  floating,
  dismissOutside,
  dismiss,
}: ModalProps & { dismiss: () => void }) {
  const enter = useMotion(1, popup, 0);
  const y = viewport.anchor;
  const x = viewport.anchorX;
  React.useEffect(() => {
    const connection = game
      .GetService("UserInputService")
      .InputBegan.Connect((input) => {
        if (
          input.KeyCode === Enum.KeyCode.Escape ||
          input.KeyCode === Enum.KeyCode.ButtonB
        )
          dismiss();
      });
    return () => connection.Disconnect();
  }, [dismiss]);
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      <textbutton
        key="Backdrop"
        Event={dismissOutside ? { Activated: dismiss } : undefined}
        {...backdrop.surface}
        BackgroundTransparency={enter.map(
          (t) => 1 - (1 - backdrop.surface.BackgroundTransparency) * t,
        )}
        AutoButtonColor={false}
        Text=""
        Size={full}
        Selectable={false}
      />
      <frame key="Viewport" Size={full} BackgroundTransparency={1} ZIndex={2}>
        <uipadding {...viewport.padding} />
        <frame
          key="Surface"
          {...popup.surface}
          Active
          AnchorPoint={new Vector2(x, y)}
          Position={enter.map(
            (t) =>
              new UDim2(x, popup.startX * (1 - t), y, popup.startY * (1 - t)),
          )}
          Size={new UDim2(1, -popup.gutter, popup.fillHeight ? 1 : 0, 0)}
          AutomaticSize={
            popup.fillHeight ? Enum.AutomaticSize.None : Enum.AutomaticSize.Y
          }
        >
          {popup.maxWidth > 0 && (
            <uisizeconstraint
              MaxSize={new Vector2(popup.maxWidth, math.huge)}
            />
          )}
          {popup.startScale !== 1 && (
            <uiscale
              Scale={enter.map(
                (t) => popup.startScale + (1 - popup.startScale) * t,
              )}
            />
          )}
          <Edges style={popup} />
          <BorderRule s={popup} />
          <frame
            key="Body"
            Size={new UDim2(1, 0, popup.fillHeight ? 1 : 0, 0)}
            BackgroundTransparency={1}
            AutomaticSize={
              popup.fillHeight ? Enum.AutomaticSize.None : Enum.AutomaticSize.Y
            }
          >
            <uipadding {...popup.padding} />
            <uilistlayout {...popup.layout} />
            {render(dismiss)}
          </frame>
          {floating?.(dismiss)}
        </frame>
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}

export function Modal(props: ModalProps) {
  const [open, set] = React.useState(false);
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) set(false);
  }, [active]);
  const dismiss = React.useCallback(() => set(false), []);
  return (
    <>
      <Action
        name={props.name}
        s={props.s}
        hover={props.hover}
        text={props.label}
        override={props.override}
        dismiss={() => set(true)}
      />
      {active && open && <Surface {...props} dismiss={dismiss} />}
    </>
  );
}

export function Graphic({
  s,
  name,
  runs,
}: ElementProps & { runs: number[][] }) {
  return (
    <frame
      key={name}
      {...s.surface}
      LayoutOrder={s.order}
      Size={UDim2.fromOffset(s.width, s.height)}
    >
      {runs.size() === 0 ? (
        <Edges style={s} />
      ) : (
        runs.map(([x, y, w, a], i) => (
          <frame
            key={tostring(i)}
            Position={UDim2.fromOffset(x, y)}
            Size={UDim2.fromOffset(w, 1)}
            BorderSizePixel={0}
            BackgroundColor3={s.label.TextColor3}
            BackgroundTransparency={
              1 - ((1 - s.label.TextTransparency) * s.opacity * a) / 255
            }
          />
        ))
      )}
    </frame>
  );
}

export function Preview({
  s,
  hover,
  label,
  popup,
  children,
}: React.PropsWithChildren<
  ElementProps & { hover: Rule; label: string; popup: Rule }
>) {
  const { hot, paint } = useButtonPaint(s, hover);
  const active = React.useContext(PageActive);
  const [anchor, set] = React.useState<TextButton>();
  const pending = React.useRef<thread>();
  const cancel = () => {
    if (pending.current) task.cancel(pending.current);
    pending.current = undefined;
  };
  const dismiss = () => {
    cancel();
    set(undefined);
  };
  const schedule = (target?: TextButton) => {
    cancel();
    // @base-ui/react/preview-card/utils/constants
    pending.current = task.delay(target ? 0.6 : 0.3, () => {
      pending.current = undefined;
      set(target);
    });
  };
  React.useEffect(() => {
    if (!active) dismiss();
    return cancel;
  }, [active]);
  const [position, move] = React.useBinding(new UDim2());
  React.useLayoutEffect(() => {
    if (!anchor) return;
    const camera = game.GetService("Workspace").CurrentCamera!;
    function update() {
      const [inset] = game.GetService("GuiService").GetGuiInset();
      const p = anchor!.AbsolutePosition.add(inset),
        size = anchor!.AbsoluteSize,
        screen = camera.ViewportSize;
      const below = p.Y + size.Y + popup.offset;
      const x = math.clamp(
        p.X + (size.X - popup.width) / 2,
        0,
        math.max(0, screen.X - popup.width),
      );
      const y =
        below + popup.height <= screen.Y
          ? below
          : math.max(0, p.Y - popup.offset - popup.height);
      move(UDim2.fromOffset(math.round(x), math.round(y)));
    }
    update();
    const connections = [
      anchor.GetPropertyChangedSignal("AbsolutePosition").Connect(update),
      anchor.GetPropertyChangedSignal("AbsoluteSize").Connect(update),
      camera.GetPropertyChangedSignal("ViewportSize").Connect(update),
      game.GetService("UserInputService").InputBegan.Connect((input) => {
        if (
          input.KeyCode === Enum.KeyCode.Escape ||
          input.KeyCode === Enum.KeyCode.ButtonB
        )
          dismiss();
      }),
    ];
    return () => connections.forEach((c) => c.Disconnect());
  }, [anchor, popup]);
  return (
    <>
      <textbutton
        key={label}
        {...s.surface}
        {...s.label}
        {...paint}
        Text={label}
        Size={UDim2.fromOffset(math.round(s.width), s.height)}
        AutoButtonColor={false}
        Event={{
          MouseEnter: (n) => (anchor ? cancel() : schedule(n)),
          MouseLeave: () => schedule(),
          SelectionGained: (n) => schedule(n),
          SelectionLost: () => schedule(),
        }}
      >
        <Edges style={s} hot={hot} />
      </textbutton>
      {active &&
        anchor !== undefined &&
        createPortal(
          <screengui
            key="CossOverlay"
            DisplayOrder={100}
            ScreenInsets={Enum.ScreenInsets.None}
            ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
            ResetOnSpawn={false}
          >
            <frame
              key="Surface"
              {...popup.surface}
              Position={position}
              Active
              Size={UDim2.fromOffset(popup.width, 0)}
              AutomaticSize={Enum.AutomaticSize.Y}
              Event={{ MouseEnter: cancel, MouseLeave: () => schedule() }}
            >
              <Edges style={popup} />
              <uipadding {...popup.padding} />
              <uilistlayout {...popup.layout} />
              {children}
            </frame>
          </screengui>,
          game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
        )}
    </>
  );
}
