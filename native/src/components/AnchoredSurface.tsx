import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { Decor, Rule } from "./Selection";
import { PageActive, full } from "./shared";
export function AnchoredSurface({
  name,
  anchor,
  align,
  alignOffset = 0,
  surface,
  gap,
  margin = gap,
  height,
  dismiss,
  children,
  scroll,
}: React.PropsWithChildren<{
  name: string;
  anchor: TextButton;
  align: "start" | "end" | "center";
  surface: Rule;
  gap: number;
  margin?: number;
  alignOffset?: number;
  height: number;
  dismiss: () => void;
  scroll?: boolean;
}>) {
  const active = React.useContext(PageActive);
  const camera = game.GetService("Workspace").CurrentCamera!;
  const width = surface.size.X.Offset;
  const [size, setSize] = React.useBinding(UDim2.fromOffset(width, height));
  const [position, setPosition] = React.useBinding(new UDim2());
  React.useLayoutEffect(() => {
    if (!active) {
      dismiss();
      return;
    }
    function place() {
      const screen = camera.ViewportSize;
      const [inset] = game.GetService("GuiService").GetGuiInset();
      const a = anchor.AbsolutePosition.add(inset);
      const right = a.X + anchor.AbsoluteSize.X;
      const below = a.Y + anchor.AbsoluteSize.Y + gap;
      const x =
        align === "end"
          ? right - width
          : align === "center"
            ? a.X + (anchor.AbsoluteSize.X - width) / 2
            : a.X;
      const h = scroll
        ? math.min(height, math.max(1, screen.Y - 2 * margin))
        : height;
      setSize(UDim2.fromOffset(width, h));
      const y =
        below + height > screen.Y - margin && a.Y > screen.Y - below
          ? a.Y - h - gap
          : below;
      setPosition(
        UDim2.fromOffset(
          math.clamp(
            x + alignOffset,
            margin,
            math.max(margin, screen.X - width - margin),
          ),
          math.clamp(y, margin, math.max(margin, screen.Y - h - margin)),
        ),
      );
    }
    place();
    const listeners = [
      anchor.GetPropertyChangedSignal("AbsolutePosition").Connect(place),
      anchor.GetPropertyChangedSignal("AbsoluteSize").Connect(place),
      camera.GetPropertyChangedSignal("ViewportSize").Connect(place),
      anchor.AncestryChanged.Connect(() => {
        if (!anchor.IsDescendantOf(game)) dismiss();
      }),
      game.GetService("UserInputService").InputBegan.Connect((input) => {
        if (
          input.KeyCode === Enum.KeyCode.Escape ||
          input.KeyCode === Enum.KeyCode.ButtonB
        ) {
          // Let a nested search list consume the first dismissal.
          const inner = game
            .GetService("Players")
            .LocalPlayer.FindFirstChildOfClass("PlayerGui")
            ?.FindFirstChild("CossOverlay");
          if (!inner?.IsA("ScreenGui") || inner.DisplayOrder <= 100) dismiss();
        }
      }),
    ];
    return () => listeners.forEach((c) => c.Disconnect());
  }, [
    anchor,
    active,
    camera,
    width,
    height,
    gap,
    margin,
    dismiss,
    align,
    alignOffset,
    scroll,
  ]);
  return createPortal(
    <screengui
      key={name}
      DisplayOrder={100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      <textbutton
        key="Backdrop"
        Text=""
        BackgroundTransparency={1}
        Size={full}
        Event={{ Activated: dismiss }}
      />
      <frame
        key="Surface"
        Position={position}
        Size={size}
        Active
        ZIndex={2}
        BorderSizePixel={0}
        BackgroundColor3={surface.base.bg}
        BackgroundTransparency={surface.base.bt}
      >
        <Decor s={surface} />
        {scroll ? (
          <scrollingframe
            key="Viewport"
            Size={full}
            CanvasSize={UDim2.fromOffset(width, height)}
            BackgroundTransparency={1}
            BorderSizePixel={0}
            ScrollBarThickness={0}
            ScrollingDirection={Enum.ScrollingDirection.Y}
          >
            {children}
          </scrollingframe>
        ) : (
          children
        )}
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
