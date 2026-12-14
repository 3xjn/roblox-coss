import React from "@rbxts/react";
import { Region, Rule } from "./Selection";

const Owner = React.createContext<{
  box: React.MutableRefObject<TextBox | undefined>;
  focus: (on: boolean) => void;
}>(undefined!);

export function FieldScope({
  width,
  order,
  height,
  render,
}: {
  width?: UDim;
  order?: number;
  height: number;
  render: (state: number) => React.ReactNode;
}) {
  const box = React.useRef<TextBox>();
  const [on, focus] = React.useState(false);
  return (
    <frame
      BackgroundTransparency={1}
      LayoutOrder={order}
      Size={new UDim2(width ?? new UDim(1, 0), new UDim(0, height))}
    >
      <Owner.Provider value={{ box, focus }}>
        {render(on ? 1 : 0)}
      </Owner.Provider>
    </frame>
  );
}

type Props = { s: Rule; name: string };
export function FieldLabel({
  s,
  name,
  children,
}: React.PropsWithChildren<Props>) {
  const owner = React.useContext(Owner);
  return (
    <Region s={s} name={name}>
      {children}
      <textbutton
        key="Focus"
        BackgroundTransparency={1}
        Text=""
        Size={UDim2.fromScale(1, 1)}
        Event={{ Activated: () => owner.box.current?.CaptureFocus() }}
      />
    </Region>
  );
}

// Keep text and cursor ownership in TextBox. Only focus changes select a new
// compiled view. The hint has independent alpha, which PlaceholderColor3 lacks.
export function Editor({ s, name }: Props) {
  const e = s.editor!;
  const { box, focus } = React.useContext(Owner);
  const [empty, setEmpty] = React.useBinding(e.value === "");
  const text = {
    FontFace: s.font,
    TextSize: s.px,
    TextXAlignment: Enum.TextXAlignment.Left,
    TextYAlignment: e.multi
      ? Enum.TextYAlignment.Top
      : Enum.TextYAlignment.Center,
    TextWrapped: e.multi,
    BackgroundTransparency: 1,
    Size: UDim2.fromScale(1, 1),
  };
  const shift = e.multi ? math.round((e.line - s.px) / 2) - 1 : -1;
  return (
    <frame key={name} Position={s.pos} Size={s.size} BackgroundTransparency={1}>
      <uipadding
        PaddingLeft={new UDim(0, e.left)}
        PaddingRight={new UDim(0, e.right)}
        PaddingTop={new UDim(0, e.top + shift)}
        PaddingBottom={new UDim(0, e.bottom - shift)}
      />
      <textbox
        key="Editor"
        ref={box}
        {...text}
        Text={e.value}
        TextColor3={s.base.fg}
        TextTransparency={s.base.ft}
        MultiLine={e.multi}
        ClearTextOnFocus={false}
        Interactable={!e.disabled}
        TextEditable={!e.readOnly && !e.disabled}
        Event={{ Focused: () => focus(true), FocusLost: () => focus(false) }}
        Change={{ Text: (b) => setEmpty(b.Text === "") }}
      />
      <textlabel
        key="Placeholder"
        {...text}
        Text={e.placeholder}
        TextColor3={e.hint}
        TextTransparency={e.fade}
        Visible={empty}
      />
    </frame>
  );
}
