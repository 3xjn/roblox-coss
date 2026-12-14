import React from "@rbxts/react";
import { Context, Edges, Placement, fill } from "./shared";

export type Children = React.PropsWithChildren<Placement>;
function StackDecor({
  gap,
  pad,
  surface,
}: {
  gap: number;
  pad: number;
  surface: boolean;
}) {
  const t = React.useContext(Context);
  const inset = new UDim(0, pad);
  return (
    <>
      {surface && <Edges style={t.toast} />}
      {pad > 0 && (
        <uipadding
          PaddingLeft={inset}
          PaddingTop={inset}
          PaddingRight={inset}
          PaddingBottom={inset}
        />
      )}
      <uilistlayout
        Padding={new UDim(0, gap)}
        SortOrder={Enum.SortOrder.LayoutOrder}
      />
    </>
  );
}
export function Stack({
  children,
  order,
  width = fill,
  gap = 8,
  pad = 0,
  surface = false,
}: Children & { gap?: number; pad?: number; surface?: boolean }) {
  const t = React.useContext(Context);
  return (
    <frame
      LayoutOrder={order}
      Size={new UDim2(width, new UDim())}
      AutomaticSize={Enum.AutomaticSize.Y}
      BackgroundColor3={t.toast.surface.BackgroundColor3}
      BorderSizePixel={0}
      BackgroundTransparency={surface ? 0 : 1}
    >
      <StackDecor gap={gap} pad={pad} surface={surface} />
      {children}
    </frame>
  );
}
export function Row({
  children,
  order,
  width = fill,
  gap = 8,
  height,
}: Children & { gap?: number; height?: number }) {
  const t = React.useContext(Context);
  return (
    <frame
      BackgroundTransparency={1}
      LayoutOrder={order}
      Size={new UDim2(width, new UDim(0, height ?? t.button.height))}
    >
      <uilistlayout
        FillDirection={Enum.FillDirection.Horizontal}
        VerticalAlignment={Enum.VerticalAlignment.Center}
        SortOrder={Enum.SortOrder.LayoutOrder}
        Padding={new UDim(0, gap)}
      />
      {children}
    </frame>
  );
}
export function Copy({
  text,
  muted = false,
  width = fill,
  order,
  wrap = false,
  small = false,
}: Placement & {
  text: string;
  muted?: boolean;
  wrap?: boolean;
  small?: boolean;
}) {
  const t = React.useContext(Context);
  const s = small
    ? t.fieldDescription
    : muted
      ? t.accordionPanel
      : t.accordionTrigger;
  return (
    <textlabel
      {...s.label}
      BackgroundTransparency={1}
      Text={text}
      LayoutOrder={order}
      TextXAlignment={Enum.TextXAlignment.Left}
      Size={new UDim2(width, new UDim(0, s.line))}
      AutomaticSize={wrap ? Enum.AutomaticSize.Y : Enum.AutomaticSize.None}
      TextWrapped={wrap}
      TextTruncate={wrap ? Enum.TextTruncate.None : Enum.TextTruncate.AtEnd}
    />
  );
}
export interface Action {
  label: string;
  run: () => void;
  disabled?: boolean;
}
export interface Options {
  items: string[];
  disabled?: boolean;
}
export function useSet(
  initial: string[],
  onChange?: (values: string[]) => void,
) {
  const [values, set] = React.useState(initial);
  function toggle(v: string) {
    const updated = values.includes(v)
      ? values.filter((x) => x !== v)
      : [...values, v];
    set(updated);
    onChange?.(updated);
  }
  return { values, toggle };
}
