import React from "@rbxts/react";
import { HintGroup, Region, Rule } from "./Selection";
export { DisplayButton as ToolbarAction } from "./Responsive";

// Use the full measured toolbar width on desktop. Preserve the same
// spacing and expose the remaining items by panning in a narrow host.
export function CompiledToolbar({
  s,
  order,
  children,
}: React.PropsWithChildren<{ s: Rule; order?: number }>) {
  return (
    <scrollingframe
      key="ToolbarViewport"
      LayoutOrder={order}
      Size={new UDim2(1, 0, 0, s.size.Y.Offset)}
      CanvasSize={s.size}
      BorderSizePixel={0}
      BackgroundTransparency={1}
      ScrollingDirection={Enum.ScrollingDirection.X}
      ElasticBehavior={Enum.ElasticBehavior.Never}
      ScrollBarThickness={0}
      ClipsDescendants
    >
      <uisizeconstraint
        MaxSize={new Vector2(s.size.X.Offset, s.size.Y.Offset)}
      />
      {/* The six tips share popup paint, including the nested picker. */}
      <HintGroup shared>
        <Region name="Toolbar" s={s}>
          {children}
        </Region>
      </HintGroup>
    </scrollingframe>
  );
}
