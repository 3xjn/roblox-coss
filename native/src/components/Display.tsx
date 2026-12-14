import React from "@rbxts/react";
import {
  Context,
  Edges,
  Style,
  Placement,
  useTextWidth,
  fill,
  useMotion,
  center,
} from "./shared";
import { Children, Stack } from "./Parts";

type Message = Children & { title: string; description?: string };
function Surface({
  children,
  style,
  pad = style.x,
  vertical = pad,
  order,
  gap = 6,
}: Children & { style: Style; pad?: number; vertical?: number; gap?: number }) {
  const x = new UDim(0, pad + style.stroke.Thickness);
  const y = new UDim(0, vertical + style.stroke.Thickness);
  return (
    <frame
      {...style.surface}
      LayoutOrder={order}
      AutomaticSize={Enum.AutomaticSize.Y}
      Size={UDim2.fromScale(1, 0)}
    >
      <Edges style={style} />
      <uipadding
        PaddingLeft={x}
        PaddingRight={x}
        PaddingTop={y}
        PaddingBottom={y}
      />
      <uilistlayout
        SortOrder={Enum.SortOrder.LayoutOrder}
        Padding={new UDim(0, gap)}
      />
      {children}
    </frame>
  );
}
function MessageBody({
  style,
  body,
  title,
  description,
  centered = false,
}: Message & { style: Style; body: Style; centered?: boolean }) {
  const align = centered
    ? Enum.TextXAlignment.Center
    : Enum.TextXAlignment.Left;
  return (
    <Stack gap={2} order={-1}>
      <textlabel
        {...style.label}
        Text={title}
        TextWrapped
        AutomaticSize={Enum.AutomaticSize.Y}
        BackgroundTransparency={1}
        Size={new UDim2(1, 0, 0, style.line)}
        TextXAlignment={align}
      />
      {description !== undefined && (
        <textlabel
          {...body.label}
          Text={description}
          TextWrapped
          AutomaticSize={Enum.AutomaticSize.Y}
          LayoutOrder={1}
          BackgroundTransparency={1}
          Size={new UDim2(1, 0, 0, body.line)}
          TextXAlignment={align}
        />
      )}
    </Stack>
  );
}
export function Alert({ children, order, title, description }: Message) {
  const t = React.useContext(Context);
  return (
    <Surface style={t.alert} order={order} vertical={t.alert.y}>
      <MessageBody
        title={title}
        description={description}
        style={t.alertTitle}
        body={t.alertDescription}
      />
      {children}
    </Surface>
  );
}
export function Card({ children, order, title, description }: Message) {
  const t = React.useContext(Context);
  return (
    <Surface style={t.card} pad={t.cardHeader.x} gap={16} order={order}>
      <MessageBody
        title={title}
        description={description}
        style={t.cardTitle}
        body={t.cardDescription}
      />
      {children}
    </Surface>
  );
}
export function Empty({ children, order, title, description }: Message) {
  const t = React.useContext(Context);
  return (
    <Surface style={t.empty} order={order} vertical={t.empty.y}>
      <MessageBody
        title={title}
        description={description}
        style={t.emptyTitle}
        body={t.emptyDescription}
        centered
      />
      {children}
    </Surface>
  );
}
export function Frame({ children, order }: Children) {
  const t = React.useContext(Context);
  return (
    <Surface style={t.frame} order={order} gap={4}>
      <Surface style={t.framePanel}>{children}</Surface>
    </Surface>
  );
}
export function Avatar({
  initials,
  image,
  order,
}: {
  initials: string;
  image?: string;
  order?: number;
}) {
  const t = React.useContext(Context);
  const s = t.avatar;
  return (
    <textlabel
      LayoutOrder={order}
      {...t.avatarFallback.surface}
      {...s.label}
      Text={initials}
      Size={UDim2.fromOffset(s.width, s.height)}
    >
      <Edges style={s} />
      {image !== undefined && (
        <imagelabel
          Image={image}
          BackgroundTransparency={1}
          Size={UDim2.fromScale(1, 1)}
          ScaleType={Enum.ScaleType.Crop}
        >
          <Edges style={s} />
        </imagelabel>
      )}
    </textlabel>
  );
}
export function Kbd({ text, order }: { text: string; order?: number }) {
  const s = React.useContext(Context).kbd;
  const width = useTextWidth(text, s);
  return (
    <textlabel
      LayoutOrder={order}
      {...s.surface}
      {...s.label}
      Text={text}
      Size={UDim2.fromOffset(width ?? s.minWidth, s.height)}
    >
      <Edges style={s} />
    </textlabel>
  );
}
export function Meter({
  value,
  max = 100,
  min = 0,
  order,
}: Placement & { value: number; max?: number; min?: number }) {
  const t = React.useContext(Context);
  const ratio = useMotion(
    math.clamp((value - min) / (max - min), 0, 1),
    t.progressIndicator,
  );
  return (
    <frame
      LayoutOrder={order}
      {...t.meterTrack.surface}
      Size={new UDim2(1, 0, 0, t.meterTrack.height)}
    >
      <Edges style={t.meterTrack} />
      <frame
        {...t.meterIndicator.surface}
        Size={ratio.map((v) => UDim2.fromScale(v, 1))}
      >
        <Edges style={t.meterTrack} />
      </frame>
    </frame>
  );
}
function useCycle(seconds: number) {
  const [phase, set] = React.useBinding(0);
  React.useEffect(() => {
    const start = os.clock();
    const connection = game
      .GetService("RunService")
      .PreRender.Connect(() => set(((os.clock() - start) / seconds) % 1));
    return () => connection.Disconnect();
  }, [seconds]);
  return phase;
}
export function Skeleton({
  width = fill,
  order,
  height,
}: Placement & { height?: number }) {
  const t = React.useContext(Context);
  const phase = useCycle(2);
  return (
    <frame
      LayoutOrder={order}
      {...t.skeleton.surface}
      Size={new UDim2(width, new UDim(0, height ?? t.skeleton.height))}
    >
      <Edges style={t.skeleton} />
      <frame
        BackgroundColor3={t.body.label.TextColor3}
        BackgroundTransparency={0.93}
        BorderSizePixel={0}
        Size={UDim2.fromScale(1, 1)}
      >
        <Edges style={t.skeleton} />
        <uigradient
          Rotation={20}
          Offset={phase.map((f) => new Vector2(f * 2 - 1, 0))}
          Transparency={
            new NumberSequence([
              new NumberSequenceKeypoint(0, 1),
              new NumberSequenceKeypoint(0.5, 0),
              new NumberSequenceKeypoint(1, 1),
            ])
          }
        />
      </frame>
    </frame>
  );
}
export function Spinner({
  size = 20,
  order,
}: {
  size?: number;
  order?: number;
}) {
  const t = React.useContext(Context);
  const phase = useCycle(1);
  return (
    <frame
      LayoutOrder={order}
      BackgroundTransparency={1}
      Rotation={phase.map((f) => 360 * f)}
      Size={UDim2.fromOffset(size, size)}
    >
      {new Array<number>(10, 0).map((_, i) => {
        const angle = (i * math.pi) / 6;
        return (
          <frame
            key={tostring(i)}
            BackgroundColor3={t.body.label.TextColor3}
            BorderSizePixel={0}
            AnchorPoint={center}
            Position={UDim2.fromScale(
              0.5 + 0.39 * math.cos(angle),
              0.5 + 0.39 * math.sin(angle),
            )}
            Rotation={90 + i * 30}
            Size={new UDim2(0.25, 0, 0, 2)}
          >
            <uicorner />
          </frame>
        );
      })}
    </frame>
  );
}
