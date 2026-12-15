import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  Edges,
  PageActive,
  NestedDismiss,
  fill,
  full,
  useButtonPaint,
  useTextWidth,
} from "./shared";
import type { Theme, DismissLayer } from "./shared";
import { useOverlayMotion } from "./DrawerMotion";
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
  right,
  fluid,
}: React.PropsWithChildren<
  ElementProps & { text: string; right?: boolean; fluid?: boolean }
>) {
  const hot = React.useContext(Hover);
  const box = s.inline!;
  const position = right
    ? new UDim2(1, box.position.X.Offset, 0, box.position.Y.Offset)
    : hot && box.position !== box.hover
      ? hot.map((on) => (on ? box.hover : box.position))
      : box.position;
  const size = fluid
    ? new UDim2(1, -s.width, 0, s.height)
    : UDim2.fromOffset(math.round(s.width), math.round(s.height));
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
      {name === "li" && (
        <textlabel
          key="Marker"
          {...s.label}
          BackgroundTransparency={1}
          Size={UDim2.fromOffset(s.line, s.line)}
          AnchorPoint={new Vector2(1, 0)}
          Text={utf8.char(0x2022)}
        />
      )}
      <textlabel
        key="Text"
        {...s.label}
        BackgroundTransparency={1}
        Size={full}
        TextXAlignment={s.textAlign ?? Enum.TextXAlignment.Left}
        TextYAlignment={Enum.TextYAlignment.Top}
        Position={UDim2.fromOffset(
          0,
          math.round((s.line - s.label.TextSize) / 2) + s.textShift,
        )}
        LineHeight={s.line / s.label.TextSize}
        Text={layout.map((row) => {
          const lines = new Array<string>();
          let start = 1;
          for (let i = 2; i < row.size(); i++) {
            const boundary = math.abs(row[i]);
            lines.push(text.sub(start, boundary - 1));
            start = boundary + (row[i] > 0 ? 1 : 0);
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
        Position={new UDim2(0, 0, 0.5, s.textShift)}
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
  const left = s.layout.HorizontalAlignment === Enum.HorizontalAlignment.Left;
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
      TextXAlignment={
        left ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Center
      }
      Interactable={!confirm?.disabled}
      Event={{
        Activated: () => {
          dismiss();
          confirm?.run();
        },
      }}
    >
      {left && <uipadding {...s.padding} />}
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

// The header and footer stay in flow. Only the textarea panel scrolls once
// its measured content exceeds the room left by the CSS viewport insets.
export function GrowingPanel({
  panel,
  popup,
  viewport,
  order,
  children,
}: React.PropsWithChildren<{
  panel: Rule;
  popup: Rule;
  viewport: Rule;
  order: number;
}>) {
  const ref = React.useRef<ScrollingFrame>();
  const [height, resize] = React.useBinding(panel.height);
  const fixed =
    popup.height -
    panel.height +
    viewport.padding.PaddingTop.Offset +
    viewport.padding.PaddingBottom.Offset;
  const camera = game.GetService("Workspace").CurrentCamera!;
  function fit(node: ScrollingFrame) {
    const limit = math.max(0, camera.ViewportSize.Y - fixed);
    // AbsoluteCanvasSize never falls below the window. Read the intrinsic
    // field height instead so shortening a long draft also shrinks the panel.
    const field = node.FindFirstChildWhichIsA("Frame");
    const content = math.max(panel.height, field?.Size.Y.Offset ?? 0);
    resize(math.min(content, limit));
    const box = node.FindFirstChildWhichIsA("TextBox", true);
    if (box?.IsFocused() && box.CursorPosition === box.Text.size() + 1)
      node.CanvasPosition = new Vector2(0, math.max(0, content - limit));
  }
  React.useLayoutEffect(() => {
    const update = () => {
      if (ref.current) fit(ref.current);
    };
    update();
    const connection = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(update);
    // Cursor navigation need not change the canvas size. Measure only when
    // scrolling is possible, coalescing pending moves and ignoring stale results.
    const node = ref.current!;
    const fieldSize = node
      .FindFirstChildWhichIsA("Frame")
      ?.GetPropertyChangedSignal("Size")
      .Connect(update);
    const box = node.FindFirstChildWhichIsA("TextBox", true);
    let revision = 0;
    function followCaret() {
      const ticket = ++revision;
      if (
        !box ||
        box.CursorPosition < 1 ||
        node.AbsoluteCanvasSize.Y <= node.AbsoluteWindowSize.Y
      )
        return;
      const cursor = box.CursorPosition;
      if (cursor === 1 || cursor === box.Text.size() + 1) {
        node.CanvasPosition = new Vector2(
          0,
          cursor === 1 ? 0 : node.AbsoluteCanvasSize.Y,
        );
        return;
      }
      task.defer(() => {
        if (ticket !== revision) return;
        const params = new Instance("GetTextBoundsParams");
        params.Font = box!.FontFace;
        params.Size = box!.TextSize;
        params.Width = box!.AbsoluteSize.X;
        params.Text = box!.Text.sub(1, cursor - 1) + utf8.char(0x200b);
        const [ok, bounds] = pcall(() =>
          game.GetService("TextService").GetTextBoundsAsync(params),
        );
        params.Destroy();
        if (!ok || ticket !== revision || !box!.Parent) return;
        const offset = node.CanvasPosition.Y;
        const top =
          box!.AbsolutePosition.Y -
          node.AbsolutePosition.Y +
          offset +
          math.max(0, bounds.Y - box!.TextSize) * box!.LineHeight;
        const bottom = top + box!.TextSize * box!.LineHeight;
        if (top < offset) node.CanvasPosition = new Vector2(0, top);
        else if (bottom > offset + node.AbsoluteWindowSize.Y)
          node.CanvasPosition = new Vector2(
            0,
            bottom - node.AbsoluteWindowSize.Y,
          );
      });
    }
    const caret = box
      ?.GetPropertyChangedSignal("CursorPosition")
      .Connect(followCaret);
    return () => {
      ++revision;
      caret?.Disconnect();
      fieldSize?.Disconnect();
      connection.Disconnect();
    };
  }, [camera, fixed, panel]);
  return (
    <scrollingframe
      key="DraftPanel"
      ref={ref}
      LayoutOrder={order}
      Size={height.map((h) => new UDim2(1, 0, 0, h))}
      CanvasSize={new UDim2()}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}
      ScrollingDirection={Enum.ScrollingDirection.Y}
      ScrollBarThickness={4}
      BackgroundTransparency={1}
      BorderSizePixel={0}
      Change={{ AbsoluteCanvasSize: fit }}
    >
      {children}
    </scrollingframe>
  );
}

export function ScrollPanel({
  order,
  children,
  popup,
}: React.PropsWithChildren<{ order: number; popup: Rule }>) {
  const [start, setStart] = React.useBinding(0);
  const [endSize, setEnd] = React.useBinding(0);
  function measure(frame: ScrollingFrame) {
    const limit = math.min(popup.scrollFade, frame.AbsoluteWindowSize.Y);
    const y = frame.CanvasPosition.Y;
    setStart(math.clamp(y, 0, limit));
    setEnd(
      math.clamp(
        frame.AbsoluteCanvasSize.Y - frame.AbsoluteWindowSize.Y - y,
        0,
        limit,
      ),
    );
  }
  function fade(top: boolean) {
    if (!popup.scrollFade) return undefined;
    return (
      <frame
        key={top ? "FadeTop" : "FadeBottom"}
        BackgroundColor3={popup.surface.BackgroundColor3}
        BorderSizePixel={0}
        ZIndex={2}
        AnchorPoint={new Vector2(0, top ? 0 : 1)}
        Position={UDim2.fromScale(0, top ? 0 : 1)}
        Size={(top ? start : endSize).map((h) => new UDim2(1, 0, 0, h))}
      >
        <uigradient
          Rotation={top ? 90 : -90}
          Transparency={new NumberSequence(0, 1)}
        />
      </frame>
    );
  }
  return (
    <frame
      key="ScrollArea"
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={new UDim2(1, 0, 0, 0)}
    >
      <uiflexitem FlexMode={Enum.UIFlexMode.Grow} />
      <scrollingframe
        key="Panel"
        Change={{
          AbsoluteWindowSize: measure,
          AbsoluteCanvasSize: measure,
          CanvasPosition: measure,
        }}
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Size={UDim2.fromScale(1, 1)}
        CanvasSize={new UDim2()}
        AutomaticCanvasSize={Enum.AutomaticSize.Y}
        ScrollingDirection={Enum.ScrollingDirection.Y}
        ScrollBarThickness={4}
      >
        {children}
      </scrollingframe>
      {fade(true)}
      {fade(false)}
    </frame>
  );
}

export function Block({ s, name }: ElementProps) {
  return (
    <frame
      key={name}
      LayoutOrder={s.order}
      {...s.surface}
      Size={
        s.stretch
          ? new UDim2(1, 0, 0, s.height)
          : UDim2.fromOffset(s.width, s.height)
      }
    >
      <Edges style={s} />
    </frame>
  );
}

function DrawerHandle({ s, top }: { s: Rule; top: number }) {
  const line = s.handle!;
  return (
    <frame
      key="Handle"
      Position={UDim2.fromOffset(0, top)}
      Size={new UDim2(1, 0, 0, s.height)}
      BackgroundTransparency={1}
    >
      <frame
        BackgroundColor3={line.color}
        BackgroundTransparency={line.fade}
        BorderSizePixel={0}
        Size={line.size}
        AnchorPoint={new Vector2(0.5, 0.5)}
        Position={UDim2.fromScale(0.5, 0.5)}
      >
        <uicorner CornerRadius={line.radius} />
      </frame>
    </frame>
  );
}

// One listener per overlay tree. A child owns dismissal (including its exit
// animation) until it unmounts, even if Escape is pressed repeatedly.
interface ModalLayer {
  depth: number;
  parent?: ModalLayer;
  child?: ModalLayer;
  finish: () => void;
  back: () => void;
  enter: React.Binding<number>;
  size: React.Binding<Vector2>;
  cover: (front?: ModalLayer) => void;
}
const ParentModal = React.createContext<ModalLayer | undefined>(undefined);

interface ModalProps extends ElementProps {
  stack?: number[][];
  handle?: Rule;
  dismissOutside?: boolean;
  floating?: (dismiss: () => void) => React.ReactNode;
  hover: Rule;
  label: string;
  override?: string;
  backdrop: Rule;
  viewport: Rule;
  popup: Rule;
  trigger?: (open: (swipe?: InputObject) => void) => React.ReactNode;
  confirmDraft?: (back: () => void) => React.ReactNode;
  onBack?: () => void;
  render: (dismiss: () => void, finish: () => void) => React.ReactNode;
}

function Surface({
  confirmDraft,
  stack,
  backdrop,
  viewport,
  popup,
  render,
  floating,
  dismissOutside,
  handle,
  dismiss: close,
  swipe,
}: ModalProps & { dismiss: () => void; swipe?: InputObject }) {
  const {
    progress: enter,
    opacity,
    dismiss: finish,
    begin,
    resize,
  } = useOverlayMotion(popup, close, swipe);
  const slide = popup.slide;
  const corners = popup.corners;
  const y = viewport.anchor;
  const x = viewport.anchorX;
  const nested = React.useRef<DismissLayer>({}).current;
  const parent = React.useContext(ParentModal);
  const surface = React.useRef<TextButton>();
  const [confirming, setConfirming] = React.useState(false);
  const returnToDraft = React.useCallback(() => {
    setConfirming(false);
    task.defer(() => {
      const box = surface.current?.FindFirstChildWhichIsA("TextBox", true);
      if (box?.Parent) box.CaptureFocus();
    });
  }, []);
  // The native textbox owns the draft. Check its current value only on close.
  const dismiss = React.useCallback(() => {
    if (confirmDraft) {
      const box = surface.current?.FindFirstChildWhichIsA("TextBox", true);
      if (box && box.Text !== "") {
        box.ReleaseFocus();
        setConfirming(true);
        return;
      }
    }
    finish();
  }, [confirmDraft, finish]);
  const [size, measure] = React.useBinding(Vector2.zero);
  const [front, cover] = React.useState<ModalLayer>();
  const layer = React.useMemo<ModalLayer>(
    () => ({
      parent,
      depth: parent ? parent.depth + 1 : 0,
      finish,
      enter,
      size,
      cover,
      back: () => {
        if (!nested.close?.()) dismiss();
      },
    }),
    [parent, enter, size, cover, nested, dismiss, finish],
  );
  React.useLayoutEffect(() => {
    if (surface.current && (stack || parent))
      measure(surface.current.AbsoluteSize);
    if (!parent) return;
    parent.child = layer;
    for (let p: ModalLayer | undefined = parent; p; p = p.parent)
      p.cover(layer);
    return () => {
      if (parent.child !== layer) return;
      parent.child = undefined;
      parent.cover(undefined);
      for (let p = parent.parent; p; p = p.parent) p.cover(parent);
    };
  }, [layer, parent]);
  React.useEffect(() => {
    if (parent) return;
    const connection = game
      .GetService("UserInputService")
      .InputBegan.Connect((input) => {
        if (
          input.KeyCode === Enum.KeyCode.Escape ||
          input.KeyCode === Enum.KeyCode.ButtonB
        ) {
          let top = layer;
          while (top.child) top = top.child;
          top.back();
        }
      });
    return () => connection.Disconnect();
  }, [layer, parent]);
  // Each captured stack row describes the parent relative to the visible
  // edge of the front drawer. Use native sizes as text wraps and the viewport
  // changes, and follow the child's motion binding during drag and dismissal.
  const level = front ? front.depth - layer.depth : 0;
  const row = stack?.[level - 1];
  const prior = stack?.[level - 2];
  const baseColor = popup.surface.BackgroundColor3;
  const projection =
    front && row && slide
      ? React.joinBindings({
          t: front.enter,
          size,
          child: front.size,
          previous: front.parent!.size,
        }).map(({ t, size, child, previous }) => {
          const from = prior?.[0] ?? 1;
          const scale = from + (row[0] - from) * t;
          const color = prior
            ? Color3.fromRGB(prior[3], prior[4], prior[5])
            : baseColor;
          const offset = (
            axis: number,
            own: number,
            last: number,
            targetSize: number,
          ) => {
            const start = prior ? own - last + prior[axis] : 0;
            return start + (own - targetSize + row[axis] - start) * t;
          };
          return {
            scale,
            color: color.Lerp(Color3.fromRGB(row[3], row[4], row[5]), t),
            position: new UDim2(
              x,
              slide[0] !== 0 ? offset(1, size.X, previous.X, child.X) : 0,
              y,
              slide[1] !== 0 ? offset(2, size.Y, previous.Y, child.Y) : 0,
            ),
          };
        })
      : undefined;
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={100 + layer.depth}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      <textbutton
        key="Backdrop"
        Event={dismissOutside ? { Activated: dismiss } : undefined}
        {...backdrop.surface}
        BackgroundTransparency={
          parent
            ? 1
            : opacity.map(
                (t) => 1 - (1 - backdrop.surface.BackgroundTransparency) * t,
              )
        }
        AutoButtonColor={false}
        Text=""
        Size={full}
        Selectable={false}
      />
      <frame key="Viewport" Size={full} BackgroundTransparency={1} ZIndex={2}>
        <uipadding {...viewport.padding} />
        {/* Sink clicks on non-interactive content before the backdrop. */}
        <textbutton
          key="Surface"
          ref={surface}
          AutoButtonColor={false}
          Text=""
          Selectable={false}
          {...popup.surface}
          BackgroundColor3={
            projection ? projection.map((p) => p.color) : baseColor
          }
          Visible={!front || slide !== undefined}
          Active
          Event={slide && !front ? { InputBegan: begin } : undefined}
          Change={
            parent || stack || popup.peek
              ? {
                  AbsoluteSize: (node) => {
                    measure(node.AbsoluteSize);
                    if (popup.peek) resize(node);
                  },
                }
              : undefined
          }
          AnchorPoint={
            slide
              ? enter.map(
                  (t) =>
                    new Vector2(x - slide[0] * (1 - t), y - slide[1] * (1 - t)),
                )
              : new Vector2(x, y)
          }
          Position={
            projection
              ? projection.map((p) => p.position)
              : enter.map(
                  (t) =>
                    new UDim2(
                      x,
                      (slide?.[2] ?? popup.startX) * (1 - t),
                      y,
                      (slide?.[3] ?? popup.startY) * (1 - t),
                    ),
                )
          }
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
          {(projection !== undefined || popup.startScale !== 1) && (
            <uiscale
              Scale={
                projection
                  ? projection.map((p) => p.scale)
                  : enter.map(
                      (t) => popup.startScale + (1 - popup.startScale) * t,
                    )
              }
            />
          )}
          {corners && popup.edge ? (
            <uicorner
              TopLeftRadius={new UDim(0, corners[0])}
              TopRightRadius={new UDim(0, corners[1])}
              BottomRightRadius={new UDim(0, corners[2])}
              BottomLeftRadius={new UDim(0, corners[3])}
            />
          ) : (
            <Edges style={popup} />
          )}
          <BorderRule s={popup} />
          <frame
            key="Body"
            Size={new UDim2(1, 0, popup.fillHeight ? 1 : 0, 0)}
            BackgroundTransparency={1}
            AutomaticSize={
              popup.fillHeight ? Enum.AutomaticSize.None : Enum.AutomaticSize.Y
            }
          >
            <uipadding
              {...popup.padding}
              PaddingBottom={
                popup.peek
                  ? enter.map(
                      (t) =>
                        new UDim(1 - t, popup.padding.PaddingBottom.Offset),
                    )
                  : popup.padding.PaddingBottom
              }
            />
            <uilistlayout {...popup.layout} />
            <NestedDismiss.Provider value={nested}>
              <ParentModal.Provider value={layer}>
                {render(dismiss, parent?.finish ?? finish)}
                {confirming && confirmDraft?.(returnToDraft)}
              </ParentModal.Provider>
            </NestedDismiss.Provider>
          </frame>
          {handle && (
            <DrawerHandle s={handle} top={popup.edge?.size.Y.Offset ?? 0} />
          )}
          {floating?.(dismiss)}
        </textbutton>
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}

export function Modal(props: ModalProps) {
  const [open, set] = React.useState(false);
  const swipe = React.useRef<InputObject>();
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) set(false);
  }, [active]);
  const dismiss = React.useCallback(() => set(false), []);
  if (props.onBack) return <Surface {...props} dismiss={props.onBack} />;
  return (
    <>
      {props.trigger ? (
        props.trigger((input) => {
          swipe.current = input;
          set(true);
        })
      ) : (
        <Action
          name={props.name}
          s={props.s}
          hover={props.hover}
          text={props.label}
          override={props.override}
          dismiss={() => set(true)}
        />
      )}
      {active && open && (
        <Surface {...props} dismiss={dismiss} swipe={swipe.current} />
      )}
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
