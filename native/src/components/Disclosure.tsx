import React from "@rbxts/react";
import { Region, Rule } from "./Selection";
import { useMotion } from "./shared";

export function Flow({
  order,
  gap,
  children,
}: React.PropsWithChildren<{ order?: number; gap: number }>) {
  return (
    <frame
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={UDim2.fromScale(1, 0)}
      AutomaticSize={Enum.AutomaticSize.Y}
    >
      <uilistlayout
        SortOrder={Enum.SortOrder.LayoutOrder}
        Padding={new UDim(0, gap)}
      />
      {children}
    </frame>
  );
}

export function Chevron({ icon, angle }: { icon: Rule; angle: number }) {
  const rotation = useMotion(angle, icon);
  return (
    <frame
      key="Chevron"
      Rotation={rotation}
      Size={icon.size}
      Position={icon.pos}
      BackgroundTransparency={1}
    >
      <Region name="Glyph" s={{ ...icon, pos: new UDim2() }} />
    </frame>
  );
}

// The browser unmounts the panel after closing. Keep the native text measured
// while clipped so interrupted transitions can resume at the current height.
export function Disclosure({
  open,
  order,
  item,
  trigger,
  panel,
  content,
  line,
  padding,
  children,
}: React.PropsWithChildren<{
  open: boolean;
  order: number;
  item: Rule;
  trigger: Rule;
  panel: Rule;
  content: Rule;
  line: number;
  padding: number;
}>) {
  const layouts = content.wraps!;
  const [layout, apply] = React.useBinding(layouts[0]);
  const measure = React.useRef<Frame>();
  const reflow = (node: Frame) => {
    const width = node.AbsoluteSize.X;
    if (width <= 0) return;
    let index = layouts.size() - 1;
    while (index > 0 && layouts[index][0] > width) index--;
    if (layout.getValue() !== layouts[index]) apply(layouts[index]);
  };
  React.useLayoutEffect(() => {
    if (measure.current) reflow(measure.current);
  }, [layouts]);
  const amount = useMotion(open ? 1 : 0, panel);
  const size = React.joinBindings({ layout, amount }).map(
    ({ layout, amount }) => layout[1] * amount,
  );
  const header = trigger.size.Y.Offset;
  return (
    <frame
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={size.map(
        (h) => new UDim2(item.size.X, new UDim(0, header + h + item.border)),
      )}
    >
      {children}
      <frame
        key="Panel"
        BackgroundTransparency={1}
        Position={panel.pos}
        ClipsDescendants
        Size={size.map((h) => new UDim2(panel.size.X, new UDim(0, h)))}
      >
        <frame
          key="Content"
          Size={new UDim2(content.size.X, new UDim())}
          ref={measure}
          Change={{ AbsoluteSize: reflow }}
          BackgroundTransparency={1}
        >
          <textlabel
            key="Body"
            BackgroundTransparency={1}
            Text={layout.map((row) => row[2])}
            FontFace={content.font}
            TextSize={content.px}
            TextColor3={content.base.fg}
            TextTransparency={content.base.ft}
            TextXAlignment={Enum.TextXAlignment.Left}
            TextYAlignment={Enum.TextYAlignment.Top}
            Size={layout.map((row) => new UDim2(1, 0, 0, row[1] - padding))}
            Position={UDim2.fromOffset(
              0,
              math.round((line - content.px) / 2) - 1,
            )}
            LineHeight={line / content.px}
          />
        </frame>
      </frame>
      {item.border > 0 && (
        <frame
          key="Divider"
          BorderSizePixel={0}
          BackgroundColor3={item.line}
          BackgroundTransparency={item.fade}
          Position={new UDim2(0, 0, 1, -item.border)}
          Size={new UDim2(1, 0, 0, item.border)}
        />
      )}
    </frame>
  );
}
