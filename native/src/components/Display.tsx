import React from "@rbxts/react";
import {
  Context,
  PageActive,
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
  vertical = style.y,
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
  gap = 2,
}: Message & { style: Style; body: Style; centered?: boolean; gap?: number }) {
  const align = centered
    ? Enum.TextXAlignment.Center
    : Enum.TextXAlignment.Left;
  return (
    <Stack gap={gap} order={-1}>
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
    <Surface
      style={t.card}
      pad={t.cardHeader.x}
      vertical={t.cardHeader.y}
      gap={16}
      order={order}
    >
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
    <Surface style={t.empty} order={order} vertical={78} gap={24}>
      <frame
        LayoutOrder={-2}
        BackgroundTransparency={1}
        Size={new UDim2(1, 0, 0, 36)}
      >
        {[-1, 1, 0].map((i) => (
          <frame
            key={tostring(i)}
            {...t.card.surface}
            Size={UDim2.fromOffset(i === 0 ? 36 : 30, i === 0 ? 36 : 30)}
            AnchorPoint={center}
            Rotation={i * 10}
            Position={new UDim2(0.5, i * 8, 0.5, 0)}
          >
            <Edges style={t.inputControl} />
            {i === 0 &&
              [-1, 0, 1].map((j) => (
                <frame
                  key={tostring(j)}
                  BorderSizePixel={0}
                  BackgroundColor3={t.input.label.TextColor3}
                  Size={UDim2.fromOffset(14, 1)}
                  Position={new UDim2(0.5, -7, 0.5, j * 5)}
                >
                  <frame
                    AnchorPoint={center}
                    Position={UDim2.fromScale(j === 0 ? 0.2 : 0.8, 0.5)}
                    Size={UDim2.fromOffset(4, 4)}
                    BackgroundColor3={t.card.surface.BackgroundColor3}
                  >
                    <uicorner />
                    <uistroke Color={t.input.label.TextColor3} />
                  </frame>
                </frame>
              ))}
          </frame>
        ))}
      </frame>
      <MessageBody
        title={title}
        description={description}
        style={t.emptyTitle}
        body={t.emptyDescription}
        gap={4}
        centered
      />
      {children}
    </Surface>
  );
}
export function Frame({
  children,
  order,
  header,
  description,
  footer,
}: Children & { header?: string; description?: string; footer?: string }) {
  const t = React.useContext(Context);
  return (
    <Surface style={t.frame} order={order} gap={0}>
      {header !== undefined && (
        <Surface order={-1} style={t.framePanelHeader}>
          <MessageBody
            title={header}
            description={description}
            style={t.accordionTrigger}
            gap={0}
            body={t.cardDescription}
          />
        </Surface>
      )}
      <Surface style={t.framePanel} gap={0}>
        {children}
      </Surface>
      {footer !== undefined && (
        <Surface order={1} style={t.framePanelFooter}>
          <textlabel
            {...t.cardDescription.label}
            BackgroundTransparency={1}
            Text={footer}
            TextXAlignment={Enum.TextXAlignment.Left}
            Size={new UDim2(1, 0, 0, t.cardDescription.line)}
          />
        </Surface>
      )}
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
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) return;
    const start = os.clock();
    const connection = game
      .GetService("RunService")
      .PreRender.Connect(() => set(((os.clock() - start) / seconds) % 1));
    return () => connection.Disconnect();
  }, [seconds, active]);
  return phase;
}
export function Skeleton({
  width = fill,
  order,
  height,
  round,
}: Placement & { height?: number; round?: boolean }) {
  const t = React.useContext(Context);
  const phase = useCycle(2);
  return (
    <frame
      LayoutOrder={order}
      {...t.skeleton.surface}
      Size={new UDim2(width, new UDim(0, height ?? t.skeleton.height))}
    >
      {round ? (
        <uicorner CornerRadius={new UDim(0.5, 0)} />
      ) : (
        <Edges style={t.skeleton} />
      )}
      <frame
        BackgroundColor3={t.body.label.TextColor3}
        BackgroundTransparency={0.93}
        BorderSizePixel={0}
        Size={UDim2.fromScale(1, 1)}
      >
        {round ? (
          <uicorner CornerRadius={new UDim(0.5, 0)} />
        ) : (
          <Edges style={t.skeleton} />
        )}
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
      {new Array<number>(22, 0).map((_, i) => {
        const angle = (i * math.pi) / 13;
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
            Rotation={90 + (i * 360) / 26}
            Size={new UDim2(0.14, 0, 0, 2)}
          >
            <uicorner />
          </frame>
        );
      })}
    </frame>
  );
}
