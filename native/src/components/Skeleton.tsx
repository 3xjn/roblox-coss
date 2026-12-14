import React from "@rbxts/react";
import { Rule, colors, Decor } from "./Selection";
import { full, PageActive } from "./shared";

export function Reveal({
  delay,
  render,
}: {
  delay: number;
  render: (loaded: boolean) => React.Element;
}) {
  const active = React.useContext(PageActive);
  const [loaded, set] = React.useState(false);
  React.useEffect(() => {
    if (!active) {
      set(false);
      return;
    }
    let pending = true;
    const timer = task.delay(delay, () => {
      pending = false;
      set(true);
    });
    return () => {
      if (pending) task.cancel(timer);
    };
  }, [delay, active]);
  return render(loaded);
}

// Sample the fixed CSS gradient in screen space. Every strip uses the same
// clock, even when adjacent cards reveal at different times. Only the visible
// part of the moving highlight needs a new native sequence.
export function SkeletonStrip({ s }: { s: Rule }) {
  const ref = React.useRef<UIGradient>();
  const a = s.sweep!;
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) return;
    const origin = os.clock();
    const gradient = ref.current!;
    const box = gradient.Parent as Frame;
    const radians = math.rad(a.angle),
      dx = math.cos(radians),
      dy = math.sin(radians);
    const tick = game.GetService("RunService").PreRender.Connect(() => {
      const viewport = game.Workspace.CurrentCamera!.ViewportSize;
      const p = box.AbsolutePosition,
        size = box.AbsoluteSize;
      const w = viewport.X * 2;
      const length = w * dx + viewport.Y * dy;
      const phase = ((os.clock() - origin - a.delay) / a.period) % 1;
      const center = w * ((0.5 + phase) % 1);
      const start =
        ((p.X - center) * dx + (p.Y - viewport.Y / 2) * dy) / length + 0.5;
      const span = (size.X * dx + size.Y * dy) / length;
      const stop = start + span;
      if (start >= a.end || stop <= a.start || span <= 0) {
        if (box.Visible) box.Visible = false;
        return;
      }
      const mid = (a.start + a.end) / 2;
      const alpha = (v: number) =>
        math.clamp(math.abs(v - mid) / (mid - a.start), 0, 1);
      const points = [new NumberSequenceKeypoint(0, alpha(start))];
      for (const v of [a.start, mid, a.end]) {
        const t = (v - start) / span;
        if (t > 0.0001 && t < 0.9999)
          points.push(new NumberSequenceKeypoint(t, alpha(v)));
      }
      points.push(new NumberSequenceKeypoint(1, alpha(stop)));
      gradient.Transparency = new NumberSequence(points);
      if (!box.Visible) box.Visible = true;
    });
    return () => tick.Disconnect();
  }, [a, active]);
  return (
    <frame key="Skeleton" Position={s.pos} Size={s.size} {...colors(s)}>
      <Decor s={s} />
      <frame
        key="Shimmer"
        Size={full}
        BackgroundColor3={a.color}
        BackgroundTransparency={a.fade}
        BorderSizePixel={0}
      >
        <uicorner CornerRadius={new UDim(0, s.radius)} />
        <uigradient ref={ref} Rotation={a.angle} />
      </frame>
    </frame>
  );
}
