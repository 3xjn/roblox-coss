import React from "@rbxts/react";
import { Edges, Theme, useButtonPaint } from "./shared";

type Rule = Theme["particles"][number];
const Group = React.createContext<{
  selected: number;
  select: (index: number) => void;
}>(undefined!);

export function DrawerMenu({
  s,
  initial,
  children,
}: React.PropsWithChildren<{ s: Rule; initial: number }>) {
  const [selected, choose] = React.useState(initial);
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [height, set] = React.useBinding(s.height);
  React.useLayoutEffect(() => {
    const measure = () =>
      set(
        math.min(
          s.height,
          math.max(
            0,
            camera.ViewportSize.Y -
              s.padding.PaddingTop.Offset -
              s.padding.PaddingBottom.Offset,
          ),
        ),
      );
    measure();
    const connection = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(measure);
    return () => connection.Disconnect();
  }, [s, camera]);
  return (
    <scrollingframe
      key="DrawerMenu"
      LayoutOrder={s.order}
      {...s.surface}
      Size={height.map((h) => new UDim2(1, 0, 0, h))}
      CanvasSize={new UDim2(1, 0, 0, s.height)}
      ScrollingDirection={Enum.ScrollingDirection.Y}
      ScrollBarThickness={0}
    >
      <Group.Provider value={{ selected, select: choose }}>
        {children}
      </Group.Provider>
    </scrollingframe>
  );
}

export function DrawerRow({
  s,
  hover,
  name,
  text,
  disabled,
  initial,
  radio,
  alternate,
  activate,
  children,
}: React.PropsWithChildren<{
  s: Rule;
  hover: Rule;
  name: string;
  text: string;
  disabled?: boolean;
  initial?: boolean;
  radio?: boolean;
  alternate?: React.ReactNode;
  activate?: () => void;
}>) {
  const group = React.useContext(Group);
  const [checked, toggle] = React.useState(initial ?? false);
  const { hot, paint } = useButtonPaint(s, hover);
  const box = s.inline!;
  const size = new UDim2(1, -box.hover.X.Offset, 0, s.height);
  if (!activate && !alternate && !disabled)
    return (
      <textlabel
        key={name !== "" ? name : "Separator"}
        {...s.surface}
        {...s.label}
        Size={size}
        Position={box.position}
        Text={text}
        TextXAlignment={Enum.TextXAlignment.Left}
      >
        <uipadding {...s.padding} />
      </textlabel>
    );
  const changed = radio
    ? (group.selected === s.order) !== initial
    : checked !== initial;
  return (
    <textbutton
      key={name}
      {...s.surface}
      {...s.label}
      {...paint}
      Text={text}
      Size={size}
      Position={box.position}
      TextXAlignment={Enum.TextXAlignment.Left}
      AutoButtonColor={false}
      Interactable={!disabled}
      Event={{
        Activated: () => {
          if (activate) activate();
          else if (radio) group.select(s.order);
          else toggle(!checked);
        },
      }}
    >
      <Edges style={s} hot={hot} />
      {text !== "" && <uipadding {...s.padding} />}
      {/* Keep multi-icon rows out of React Lua's nested array reconciliation.
          Its stable key on a raw children array becomes a text child on update. */}
      <React.Fragment key="Content">
        {changed && alternate !== undefined ? alternate : children}
      </React.Fragment>
    </textbutton>
  );
}

// Chromium draws a thin dashed border with three stroke widths of paint
// separated by two widths of space, sharing any excess among the gaps.
function DashedEdge({ rail }: { rail: Rule }) {
  const edge = rail.edge!;
  const thickness = edge.size.X.Offset;
  const length = 3 * thickness;
  const count = math.max(1, math.round(rail.height / (5 * thickness)));
  const stride = (rail.height - length) / math.max(1, count - 1);
  return (
    <frame
      key="Edge"
      AnchorPoint={new Vector2(1, 0)}
      Position={edge.position}
      Size={edge.size}
      BackgroundTransparency={1}
    >
      {new Array<number>(count, 0).map((_, i) => (
        <frame
          key={tostring(i)}
          Position={UDim2.fromOffset(0, math.round(i * stride))}
          Size={new UDim2(1, 0, 0, length)}
          BackgroundColor3={rail.stroke.Color}
          BackgroundTransparency={rail.stroke.Transparency}
          BorderSizePixel={0}
        />
      ))}
    </frame>
  );
}
export function SwipeArea({
  host,
  rail,
  caption,
  body,
  label,
  title,
  instruction,
  open,
}: {
  host: Rule;
  rail: Rule;
  caption: Rule;
  body: Rule;
  label: Rule;
  title: string;
  instruction: string;
  open: (input: InputObject) => void;
}) {
  return (
    <frame
      key="SwipePreview"
      {...host.surface}
      Size={new UDim2(1, 0, 0, host.height)}
    >
      <Edges style={host} />
      <uipadding {...host.padding} />
      <frame key="Content" {...body.surface} Size={UDim2.fromScale(1, 1)}>
        <uipadding {...body.padding} />
        <textlabel
          key="Instruction"
          {...label.surface}
          {...label.label}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={UDim2.fromScale(0.5, 0.5)}
          Size={UDim2.fromScale(1, 1)}
          Text={instruction}
          TextWrapped
          LineHeight={label.line / label.label.TextSize}
        >
          <uisizeconstraint MaxSize={new Vector2(label.maxWidth, math.huge)} />
        </textlabel>
      </frame>
      <frame
        key="SwipeArea"
        {...rail.surface}
        Active
        Size={new UDim2(0, rail.width, 1, 0)}
        ZIndex={2}
        Event={{
          InputBegan: (_node, input) => {
            if (
              input.UserInputType === Enum.UserInputType.MouseButton1 ||
              input.UserInputType === Enum.UserInputType.Touch
            )
              open(input);
          },
        }}
      >
        <textlabel
          key="Caption"
          {...caption.surface}
          {...caption.label}
          Text={title}
          Rotation={90}
          AnchorPoint={new Vector2(0.5, 0.5)}
          Position={caption.inline!.position}
          Size={UDim2.fromOffset(caption.width, caption.height)}
        />
        {rail.edge && <DashedEdge rail={rail} />}
      </frame>
    </frame>
  );
}
