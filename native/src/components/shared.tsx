import React from "@rbxts/react";
import { themes } from "./styles";

// Hosts can suspend animation loops and keyboard shortcuts on retained, hidden pages.
export const MobileOverlay = React.createContext(false);
export const BelowMd = React.createContext(false);
export const PageActive = React.createContext(true);
// A portal child can consume the modal's back action before the parent closes.
export interface DismissLayer {
  close?: () => boolean;
}
export const NestedDismiss = React.createContext<DismissLayer | undefined>(
  undefined,
);
export type Theme = (typeof themes)[keyof typeof themes];
export const Context = React.createContext<Theme>(themes.darkwide);
export type Style = typeof themes.darkwide.body;
export interface Placement {
  order?: number;
  width?: UDim;
}
export const fill = new UDim(1, 0);
export const full = UDim2.fromScale(1, 1);
export const center = new Vector2(0.5, 0.5);

// Measure at a common high resolution so layout does not inherit the
// integer rounding of the paint size. Keep natural sizing until ready.
export function useTextWidth(text: string, style: Style, enabled = true) {
  const [width, setWidth] = React.useState<number>();
  React.useEffect(() => {
    if (!enabled) return;
    let live = true;
    task.spawn(() => {
      const params = new Instance("GetTextBoundsParams");
      params.Font = style.label.FontFace;
      params.Size = 100;
      params.Text = text;
      params.Width = 100000;
      const [ok, bounds] = pcall(() =>
        game.GetService("TextService").GetTextBoundsAsync(params),
      );
      params.Destroy();
      if (live && ok) {
        const px =
          (bounds.X * style.size * 1.26) / 101 +
          2 * (style.x + style.stroke.Thickness);
        setWidth(math.max(style.minWidth, math.round(px)));
      }
    });
    return () => {
      live = false;
    };
  }, [text, style, enabled]);
  return width;
}

export function Provider({
  dark = true,
  viewport,
  children,
}: React.PropsWithChildren<{ dark?: boolean; viewport?: number }>) {
  const camera = game.GetService("Workspace").CurrentCamera!;
  function breakpoint() {
    const width = viewport ?? camera.ViewportSize.X;
    return width < 640 ? 0 : width < 768 ? 1 : width < 800 ? 2 : 3;
  }
  const [size, setSize] = React.useState(breakpoint);
  const compact = size === 0;
  React.useLayoutEffect(() => {
    function resize() {
      setSize(breakpoint());
    }
    resize();
    const connection = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(resize);
    return () => connection.Disconnect();
  }, [camera, viewport]);
  const theme = dark
    ? compact
      ? themes.darkcompact
      : themes.darkwide
    : compact
      ? themes.lightcompact
      : themes.lightwide;
  return (
    <BelowMd.Provider value={size < 2}>
      <MobileOverlay.Provider value={size < 3}>
        <Context.Provider value={theme}>{children}</Context.Provider>
      </MobileOverlay.Provider>
    </BelowMd.Provider>
  );
}

// Bind paint directly to the native button state. Layout stays on the base style.
export function useButtonPaint(base: Style, hot: Style) {
  const [over, setOver] = React.useBinding(false);
  return {
    hot: { over, style: hot },
    paint: {
      Change: {
        GuiState: (button: TextButton) =>
          setOver(
            button.GuiState === Enum.GuiState.Hover ||
              button.GuiState === Enum.GuiState.Press,
          ),
      },
      BackgroundColor3: over.map(
        (on) => (on ? hot : base).surface.BackgroundColor3,
      ),
      BackgroundTransparency: over.map(
        (on) => (on ? hot : base).surface.BackgroundTransparency,
      ),
      TextColor3: over.map((on) => (on ? hot : base).label.TextColor3),
    },
  };
}
export function Edges({
  style,
  hot,
}: {
  style: Style;
  hot?: { over: React.Binding<boolean>; style: Style };
}) {
  return (
    <>
      <uicorner CornerRadius={style.corner} />
      {style.stroke.Thickness > 0 && (
        <uistroke
          {...style.stroke}
          Color={
            hot
              ? hot.over.map((on) => (on ? hot.style : style).stroke.Color)
              : style.stroke.Color
          }
          Transparency={
            hot
              ? hot.over.map(
                  (on) => (on ? hot.style : style).stroke.Transparency,
                )
              : style.stroke.Transparency
          }
          ApplyStrokeMode={Enum.ApplyStrokeMode.Border}
          BorderStrokePosition={Enum.BorderStrokePosition.Inner}
        />
      )}
    </>
  );
}

function cubic(t: number, a: number, b: number) {
  const u = 1 - t;
  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
}
// Solve CSS cubic-bezier time before evaluating the progress axis.
export function ease(t: number, curve: number[]) {
  if (t >= 1) return 1;
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (cubic(mid, curve[0], curve[2]) < t) lo = mid;
    else hi = mid;
  }
  return cubic((lo + hi) / 2, curve[1], curve[3]);
}
export function useMotion(
  target: number,
  style: Pick<Style, "duration" | "curve">,
  initial = target,
) {
  return useTween(
    target,
    style,
    (from, to, t) => from + (to - from) * t,
    initial,
  );
}

export function useTween<T>(
  target: T,
  style: Pick<Style, "duration" | "curve">,
  interpolate: (from: T, to: T, t: number) => T,
  initial = target,
) {
  const [binding, update] = React.useBinding(initial);
  React.useLayoutEffect(() => {
    const from = binding.getValue();
    if (from === target) return;
    if (style.duration === 0) {
      update(target);
      return;
    }
    const start = os.clock();
    const connection = game.GetService("RunService").PreRender.Connect(() => {
      const elapsed = (os.clock() - start) / style.duration;
      update(
        elapsed >= 1
          ? target
          : interpolate(from, target, ease(elapsed, style.curve)),
      );
      if (elapsed >= 1) connection.Disconnect();
    });
    return () => connection.Disconnect();
  }, [target, style]);
  return binding;
}

export interface Choice<T> {
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
}
export function useChoice<T>(
  props: Choice<T>,
  fallback: T,
): [T, (value: T) => void] {
  const [localValue, setLocal] = React.useState<T>(
    props.defaultValue ?? fallback,
  );
  return [
    props.value ?? localValue,
    (v: T) => {
      if (props.value === undefined) setLocal(v);
      props.onValueChange?.(v);
    },
  ];
}
