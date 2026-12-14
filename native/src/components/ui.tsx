import React from "@rbxts/react";
import { Context, fill, Edges } from "./shared";
import type { themes } from "./styles";

type Utility = (typeof themes.darkwide.utilities)[number];
// @rbxts/react narrows JSX attributes to ReactNode (which excludes strings).
// Only the source form admits raw JSX text. The plugin moves it to the
// typed content prop before roblox-ts typechecks the native form.
type Props = (
  | { className: string; styleId?: never; children?: any }
  | { className?: never; styleId: number }
) & { order?: number };
const zero = new UDim();

function useStyle(props: Props, hover = false) {
  const theme = React.useContext(Context);
  assert(
    props.styleId !== undefined,
    "Inline classes require the roblox-ts transform",
  );
  return theme.utilities[props.styleId * 2 + (hover ? 1 : 0)];
}

function Decor({ s }: { s: Utility }) {
  const p = s.padding;
  return (
    <>
      {(s.corner.Scale > 0 ||
        s.corner.Offset > 0 ||
        s.stroke.Thickness > 0) && <Edges style={s} />}
      {s.grow && <uiflexitem FlexMode={Enum.UIFlexMode.Fill} />}
      {p.PaddingLeft.Offset +
        p.PaddingRight.Offset +
        p.PaddingTop.Offset +
        p.PaddingBottom.Offset >
        0 && <uipadding {...p} />}
      {s.flex && <uilistlayout {...s.layout} />}
    </>
  );
}

function box(s: Utility, order?: number, button = false) {
  const hug = button && !s.w && !s.grow;
  const auto = !s.h && !s.grow;
  return {
    ...s.surface,
    LayoutOrder: order ?? 0,
    Size: new UDim2(s.w ?? (hug || s.grow ? zero : fill), s.h ?? zero),
    AutomaticSize: hug
      ? auto
        ? Enum.AutomaticSize.XY
        : Enum.AutomaticSize.X
      : auto
        ? Enum.AutomaticSize.Y
        : Enum.AutomaticSize.None,
  };
}

export function Box(
  props: React.PropsWithChildren<Props & { content?: React.ReactNode }>,
) {
  const s = useStyle(props);
  assert(props.styleId !== undefined);
  return (
    <frame {...box(s, props.order)}>
      <Decor s={s} />
      {props.content ?? props.children}
    </frame>
  );
}
export function Text(props: Props & { content?: string }) {
  const s = useStyle(props);
  return (
    <textlabel
      {...box(s, props.order)}
      {...s.label}
      Text={props.content ?? ""}
      TextXAlignment={s.textAlign ?? Enum.TextXAlignment.Left}
    >
      <Decor s={s} />
    </textlabel>
  );
}
export function Button(
  props: React.PropsWithChildren<
    Props & {
      content?: string | React.ReactNode;
      onClick?: () => void;
      disabled?: boolean;
    }
  >,
) {
  const [hover, setHover] = React.useState(false);
  const s = useStyle(props, hover && !props.disabled);
  assert(props.styleId !== undefined);
  const content = props.content ?? props.children;
  const label = typeIs(content, "string");
  return (
    <textbutton
      {...box(s, props.order, true)}
      {...s.label}
      AutoButtonColor={false}
      Text={label ? content : ""}
      Interactable={!props.disabled}
      TextXAlignment={s.textAlign ?? Enum.TextXAlignment.Center}
      Event={{
        MouseEnter: () => setHover(true),
        MouseLeave: () => setHover(false),
        Activated: () => props.onClick?.(),
      }}
    >
      <Decor s={s} />
      {!label && content}
    </textbutton>
  );
}
