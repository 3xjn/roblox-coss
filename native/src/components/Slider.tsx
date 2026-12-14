import React from "@rbxts/react";
import {
  Choice,
  Context,
  Edges,
  Placement,
  center,
  fill,
  useMotion,
} from "./shared";

interface SliderProps extends Placement, Choice<number> {
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  thumbAlignment?: "edge" | "center";
  onValueCommitted?: (value: number) => void;
}

export function Slider(props: SliderProps) {
  const {
    min = 0,
    max = 100,
    step = 1,
    disabled = false,
    thumbAlignment = "edge",
    width = fill,
    order,
  } = props;
  assert(max > min && step > 0, "Slider requires positive range and step");
  const t = React.useContext(Context);
  const thumb = t.sliderThumb,
    track = t.sliderTrack,
    indicator = t.sliderIndicator;
  const inset = thumbAlignment === "edge" ? thumb.width / 2 : 0;
  const [dragging, setDragging] = React.useState(false);
  const scale = useMotion(dragging ? thumb.scale : 1, thumb);
  const active = React.useRef<InputObject>();
  const value = React.useRef(props.defaultValue ?? min);
  const [fraction, setFraction] = React.useBinding(
    math.clamp(((props.value ?? value.current) - min) / (max - min), 0, 1),
  );
  const latest = React.useRef(props);
  latest.current = props;
  const ref = React.useRef<TextButton>();
  const shift = React.useRef(0);
  React.useLayoutEffect(() => {
    value.current = math.clamp(props.value ?? value.current, min, max);
    setFraction((value.current - min) / (max - min));
  }, [props.value, min, max]);
  function change(raw: number) {
    const snapped = math.clamp(
      min + math.round((raw - min) / step) * step,
      min,
      max,
    );
    if (value.current === snapped) return;
    if (latest.current.value === undefined) {
      value.current = snapped;
      setFraction((snapped - min) / (max - min));
    }
    latest.current.onValueChange?.(snapped);
  }
  function move(x: number) {
    const node = ref.current!;
    const travel = node.AbsoluteSize.X - 2 * inset;
    if (travel > 0)
      change(
        min +
          ((x - node.AbsolutePosition.X - inset - shift.current) / travel) *
            (max - min),
      );
  }
  React.useEffect(() => {
    if (disabled) {
      active.current = undefined;
      setDragging(false);
      return;
    }
    const input = game.GetService("UserInputService");
    const mouse = Enum.UserInputType.MouseButton1;
    const changed = input.InputChanged.Connect((event) => {
      const held = active.current;
      if (
        held &&
        (held === event ||
          (held.UserInputType === mouse &&
            event.UserInputType === Enum.UserInputType.MouseMovement))
      )
        move(event.Position.X);
    });
    function release() {
      if (!active.current) return;
      active.current = undefined;
      setDragging(false);
      latest.current.onValueCommitted?.(value.current);
    }
    const ended = input.InputEnded.Connect((event) => {
      if (
        event === active.current ||
        (active.current?.UserInputType === mouse &&
          event.UserInputType === mouse)
      )
        release();
    });
    const blurred = input.WindowFocusReleased.Connect(release);
    return () => {
      changed.Disconnect();
      ended.Disconnect();
      blurred.Disconnect();
    };
  }, [min, max, step, inset, disabled]);
  function position(f: number) {
    return new UDim(f, inset * (1 - 2 * f));
  }
  return (
    <textbutton
      ref={ref}
      Text=""
      AutoButtonColor={false}
      BorderSizePixel={0}
      BackgroundTransparency={1}
      LayoutOrder={order}
      Size={new UDim2(width, new UDim(0, thumb.height))}
      Interactable={!disabled}
      Event={{
        InputBegan: (node, event) => {
          if (disabled || active.current) return;
          if (
            event.UserInputType !== Enum.UserInputType.MouseButton1 &&
            event.UserInputType !== Enum.UserInputType.Touch
          )
            return;
          active.current = event;
          const distance =
            event.Position.X -
            node.AbsolutePosition.X -
            inset -
            fraction.getValue() * (node.AbsoluteSize.X - 2 * inset);
          shift.current = math.abs(distance) <= thumb.width / 2 ? distance : 0;
          setDragging(true);
          move(event.Position.X);
        },
      }}
    >
      <uisizeconstraint MinSize={new Vector2(t.sliderControl.minWidth, 0)} />
      <frame
        key="Rail"
        {...t.rail.surface}
        AnchorPoint={center}
        Position={UDim2.fromScale(0.5, 0.5)}
        Size={new UDim2(1, -t.rail.left - t.rail.right, 0, track.height)}
      >
        <Edges style={t.rail} />
      </frame>
      <frame
        key="Fill"
        {...indicator.surface}
        AnchorPoint={new Vector2(0, 0.5)}
        Position={new UDim2(0, indicator.offset, 0.5, 0)}
        Size={fraction.map(
          (f) => new UDim2(position(f), new UDim(0, track.height)),
        )}
      >
        <Edges style={indicator} />
      </frame>
      <frame
        key="Thumb"
        {...thumb.surface}
        AnchorPoint={center}
        Position={fraction.map((f) => new UDim2(position(f), new UDim(0.5, 0)))}
        Size={UDim2.fromOffset(thumb.width, thumb.height)}
      >
        <Edges style={thumb} />
        <uiscale Scale={scale} />
      </frame>
    </textbutton>
  );
}
