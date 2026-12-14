import React from "@rbxts/react";
import { Rule, Decor, colors } from "./Selection";
import { ease } from "./shared";

const input = game.GetService("UserInputService");
const run = game.GetService("RunService");
// Base UI scroll-area/constants, in pixels and seconds.
const minimum = 16;
const scrollTimeout = 0.5;

export function ScrollBox({
  s,
  children,
}: React.PropsWithChildren<{ s: Rule; name: string }>) {
  const spec = s.scroll!;
  const horizontal = spec.width > 0;
  const vertical = spec.height > 0;
  const margin = spec.margin;
  const bar = spec.thickness;
  const both = horizontal && vertical;
  const viewport = React.useRef<ScrollingFrame>();
  const [position, move] = React.useBinding(Vector2.zero);
  const [windowSize, resize] = React.useBinding(Vector2.zero);
  const state = React.joinBindings({ position, windowSize });
  const [visibility, update] = React.useBinding(0);
  const hover = React.useRef(false);
  const release = React.useRef<() => void>();
  const hide = React.useRef<thread>();
  const motion = React.useRef<RBXScriptConnection>();
  const active = React.useRef(false);
  const lastScroll = React.useRef(-math.huge);

  function transition(show: boolean) {
    if (active.current === show) return;
    active.current = show;
    motion.current?.Disconnect();
    const from = visibility.getValue();
    const start = os.clock();
    const duration = show ? spec.show : spec.duration;
    motion.current = run.PreRender.Connect(() => {
      const t = duration > 0 ? (os.clock() - start) / duration : 1;
      update(from + ((show ? 1 : 0) - from) * ease(t, spec.curve));
      if (t >= 1) motion.current?.Disconnect();
    });
  }
  function refresh() {
    if (hide.current) {
      task.cancel(hide.current);
      hide.current = undefined;
    }
    if (hover.current || release.current) {
      transition(true);
      return;
    }
    const remaining = math.max(
      0,
      lastScroll.current + scrollTimeout - os.clock(),
    );
    if (remaining > 0) transition(true);
    hide.current = task.delay(spec.delay + remaining, () => {
      hide.current = undefined;
      transition(false);
    });
  }
  React.useLayoutEffect(() => {
    const node = viewport.current!;
    resize(node.AbsoluteWindowSize);
    move(node.CanvasPosition);
    active.current = hover.current;
    update(hover.current ? 1 : 0);
    return () => {
      release.current?.();
      if (hide.current) task.cancel(hide.current);
      hide.current = undefined;
      motion.current?.Disconnect();
      motion.current = undefined;
    };
  }, [spec]);
  function scrollbar(x: boolean) {
    const canvas = x ? spec.width : spec.height;
    if (canvas === 0) return undefined;
    const axis = (v: Vector2 | Vector3) => (x ? v.X : v.Y);
    const reserve = 2 * margin + (both ? bar : 0);
    const length = (window: number) => math.max(0, window - reserve);
    const thumb = (window: number) =>
      math.min(
        length(window),
        math.max(minimum, (length(window) * window) / canvas),
      );
    function begin(track: GuiObject, event: InputObject) {
      const mouse = event.UserInputType === Enum.UserInputType.MouseButton1;
      if (
        release.current ||
        (!mouse && event.UserInputType !== Enum.UserInputType.Touch)
      )
        return;
      const panel = viewport.current!;
      const size = axis(panel.AbsoluteWindowSize);
      const travel = length(size) - thumb(size);
      const overflow = canvas - size;
      if (travel <= 0 || overflow <= 0) return;
      const offset =
        axis(event.Position) -
        axis(track.AbsolutePosition) -
        (axis(panel.CanvasPosition) * travel) / overflow;
      const grip =
        offset < 0 || offset > thumb(size) ? thumb(size) / 2 : offset;
      function drag(e: InputObject) {
        const value =
          math.clamp(
            (axis(e.Position) - axis(track.AbsolutePosition) - grip) / travel,
            0,
            1,
          ) * overflow;
        const p = panel.CanvasPosition;
        panel.CanvasPosition = x
          ? new Vector2(value, p.Y)
          : new Vector2(p.X, value);
      }
      const moved = input.InputChanged.Connect((e) => {
        if (
          mouse
            ? e.UserInputType === Enum.UserInputType.MouseMovement
            : e === event
        )
          drag(e);
      });
      function finish() {
        release.current?.();
        refresh();
      }
      const ended = input.InputEnded.Connect((e) => {
        if (
          mouse
            ? e.UserInputType === Enum.UserInputType.MouseButton1
            : e === event
        )
          finish();
      });
      const blur = input.WindowFocusReleased.Connect(finish);
      release.current = () => {
        moved.Disconnect();
        ended.Disconnect();
        blur.Disconnect();
        release.current = undefined;
      };
      refresh();
      drag(event);
    }
    const edge = s.border + margin;
    return (
      <textbutton
        key={x ? "Horizontal" : "Vertical"}
        Text=""
        AutoButtonColor={false}
        Selectable={false}
        BackgroundTransparency={1}
        ZIndex={4}
        Event={{ InputBegan: begin }}
        Position={
          x
            ? new UDim2(0, edge, 1, -edge - bar)
            : new UDim2(1, -edge - bar, 0, edge)
        }
        Size={
          x
            ? new UDim2(1, -reserve - 2 * s.border, 0, bar)
            : new UDim2(0, bar, 1, -reserve - 2 * s.border)
        }
      >
        <frame
          key="Thumb"
          BorderSizePixel={0}
          BackgroundColor3={spec.color}
          BackgroundTransparency={visibility.map(
            (v) => 1 - v * (1 - spec.transparency),
          )}
          Size={windowSize.map((v) =>
            x
              ? UDim2.fromOffset(thumb(v.X), bar)
              : UDim2.fromOffset(bar, thumb(v.Y)),
          )}
          Position={state.map(({ position: p, windowSize: w }) => {
            const size = axis(w);
            const start =
              math.clamp(axis(p) / math.max(1, canvas - size), 0, 1) *
              (length(size) - thumb(size));
            return x ? UDim2.fromOffset(start, 0) : UDim2.fromOffset(0, start);
          })}
        >
          <uicorner CornerRadius={new UDim(0, spec.radius)} />
        </frame>
      </textbutton>
    );
  }
  function fade(top: boolean) {
    if (!spec.fade || !vertical) return undefined;
    const corner = new UDim(0, math.max(0, s.radius - s.border));
    const square = new UDim(0, 0);
    return (
      <frame
        key={top ? "FadeTop" : "FadeBottom"}
        BackgroundColor3={spec.background}
        BorderSizePixel={0}
        ZIndex={3}
        AnchorPoint={new Vector2(0, top ? 0 : 1)}
        Position={
          new UDim2(0, s.border, top ? 0 : 1, top ? s.border : -s.border)
        }
        Size={state.map(
          ({ position: p, windowSize: w }) =>
            new UDim2(
              1,
              -2 * s.border,
              0,
              math.clamp(top ? p.Y : spec.height - w.Y - p.Y, 0, spec.fade),
            ),
        )}
      >
        <uicorner
          TopLeftRadius={top ? corner : square}
          TopRightRadius={top ? corner : square}
          BottomLeftRadius={top ? square : corner}
          BottomRightRadius={top ? square : corner}
        />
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
      Size={s.size}
      Position={s.pos}
      {...colors(s)}
      Event={{
        MouseEnter: () => {
          hover.current = true;
          refresh();
        },
        MouseLeave: () => {
          hover.current = false;
          refresh();
        },
      }}
    >
      <Decor s={s} />
      <scrollingframe
        key="Viewport"
        ref={viewport}
        BorderSizePixel={0}
        BackgroundTransparency={1}
        ScrollBarThickness={0}
        ElasticBehavior={Enum.ElasticBehavior.Never}
        ScrollingDirection={
          both
            ? Enum.ScrollingDirection.XY
            : horizontal
              ? Enum.ScrollingDirection.X
              : Enum.ScrollingDirection.Y
        }
        Position={UDim2.fromOffset(s.border, s.border)}
        Size={new UDim2(1, -2 * s.border, 1, -2 * s.border)}
        CanvasSize={UDim2.fromOffset(spec.width, spec.height)}
        Change={{
          AbsoluteWindowSize: (n) => resize(n.AbsoluteWindowSize),
          CanvasPosition: (n) => {
            move(n.CanvasPosition);
            lastScroll.current = os.clock();
            if (!hover.current && !release.current) refresh();
          },
        }}
      >
        {children}
      </scrollingframe>
      {fade(true)}
      {fade(false)}
      {scrollbar(true)}
      {scrollbar(false)}
    </frame>
  );
}
