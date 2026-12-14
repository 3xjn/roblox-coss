import React from "@rbxts/react";
import { Rule, colors, Decor } from "./Selection";
import { PageActive, useMotion } from "./shared";

interface GaugeSpec {
  min: number;
  max: number;
  initial: number;
  increment?: number;
  period?: number;
}

export function Gauge({
  track,
  bar,
  spec,
}: {
  track: Rule;
  bar: Rule;
  spec: GaugeSpec;
}) {
  const { min, max, initial, increment, period } = spec;
  const active = React.useContext(PageActive);
  const [value, setValue] = React.useState(initial);
  React.useEffect(() => {
    if (
      !active ||
      period === undefined ||
      increment === undefined ||
      value >= max
    )
      return;
    const random = new Random();
    let current = value;
    let timer: thread;
    const tick = () => {
      current = math.min(
        max,
        math.round(current + random.NextNumber() * increment),
      );
      setValue(current);
      if (current < max) timer = task.delay(period, tick);
    };
    timer = task.delay(period, tick);
    return () => {
      if (current < max) task.cancel(timer);
    };
  }, [active, period, increment, max]);
  const fraction = useMotion((value - min) / (max - min), bar);
  // Clip a full-width rounded surface. CSS overflow:hidden keeps the
  // leading corners round and the moving edge straight up to the end.
  return (
    <frame
      key="Track"
      {...colors(track)}
      Position={track.pos}
      Size={track.size}
    >
      <Decor s={track} />
      <frame
        key="Indicator"
        ClipsDescendants
        BackgroundTransparency={1}
        BorderSizePixel={0}
        Position={bar.pos}
        Size={fraction.map((f) => UDim2.fromScale(f, 1))}
      >
        <frame
          key="Paint"
          {...colors(bar)}
          Size={fraction.map((f) => UDim2.fromScale(f > 0 ? 1 / f : 1, 1))}
        >
          {track.radius > 0 && (
            <uicorner CornerRadius={new UDim(0, track.radius)} />
          )}
        </frame>
      </frame>
    </frame>
  );
}
