import React from "@rbxts/react";
import { BelowMd, full, useMotion } from "./shared";
import { Rule, Decor, Hot, colors, label } from "./Selection";

import { Chevron } from "./Disclosure";

interface FoldState {
  open: boolean;
  toggle: () => void;
  hidden: React.Binding<number>;
}
const Fold = React.createContext<FoldState | undefined>(undefined);
function FoldOwner({
  panel,
  children,
}: React.PropsWithChildren<{ panel: Rule }>) {
  const [open, set] = React.useState(false);
  const hidden = useMotion(open ? 0 : panel.size.Y.Offset, panel);
  return (
    <Fold.Provider value={{ open, toggle: () => set((v) => !v), hidden }}>
      {children}
    </Fold.Provider>
  );
}

// Each ancestor loses exactly the concealed part of the panel's height.
// All nodes read one motion binding, including on an interrupted close.
export function FoldBox({
  s,
  name,
  children,
}: React.PropsWithChildren<{ s: Rule; name: string }>) {
  const { hidden } = React.useContext(Fold)!;
  const clip = name === "collapsible-panel";
  return (
    <frame
      key={name}
      Position={s.pos}
      {...colors(s)}
      ClipsDescendants={clip}
      Visible={clip ? hidden.map((v) => v < s.size.Y.Offset) : true}
      Size={hidden.map((v) => s.size.sub(UDim2.fromOffset(0, v)))}
    >
      <Decor s={s} />
      {children}
    </frame>
  );
}
export function FoldArrow({ s }: { s: Rule }) {
  const { open } = React.useContext(Fold)!;
  return <Chevron icon={s} angle={open ? s.rotation! : 0} />;
}

// Slots are grouped by viewport condition and then by minimum container width.
// Only crossing a boundary changes the selected JSX properties.
export function Responsive({
  rules,
  panels,
  order,
  render,
}: {
  rules: Rule[];
  panels?: Rule[];
  order?: number;
  render: (index: number) => React.ReactNode;
}) {
  const below = React.useContext(BelowMd);
  const host = React.useRef<Frame>();
  const [width, setWidth] = React.useState(math.huge);
  function chooseLayout(w: number) {
    for (let i = rules.size() - 1; i >= 0; i--) {
      const rule = rules[i];
      if ((!rule.medium || below) && w >= rule.min!) return i;
    }
    return 0;
  }
  const index = chooseLayout(math.max(180, width));
  function resize(node: Frame) {
    const w = node.AbsoluteSize.X;
    if (w > 0 && chooseLayout(math.max(180, w)) !== index) setWidth(w);
  }
  React.useLayoutEffect(() => {
    if (host.current) setWidth(host.current.AbsoluteSize.X);
  }, [rules, below]);
  return (
    <frame
      key="Content"
      ref={host}
      BackgroundTransparency={1}
      LayoutOrder={order}
      AutomaticSize={panels ? Enum.AutomaticSize.Y : Enum.AutomaticSize.None}
      Size={new UDim2(1, 0, 0, panels ? 0 : rules[index].size.Y.Offset)}
      Change={{ AbsoluteSize: resize }}
    >
      {panels ? (
        <FoldOwner panel={panels[index]}>{render(index)}</FoldOwner>
      ) : (
        render(index)
      )}
    </frame>
  );
}

// Only upstream disclosure triggers toggle a panel. Other buttons in these
// examples supply pointer feedback without a click handler.
export function DisplayButton({
  s,
  trigger,
  disabled,
  onActivate,
  children,
}: React.PropsWithChildren<{
  s: Rule;
  trigger?: boolean;
  disabled?: boolean;
  onActivate?: (button: TextButton) => void;
}>) {
  const fold = React.useContext(Fold);
  const [over, hover] = React.useBinding(false);
  const [pressed, press] = React.useBinding(false);
  const grouped = (s.pressFade ?? 0) > 0;
  const button = (
    <textbutton
      key={trigger ? "Trigger" : "Button"}
      Interactable={!disabled}
      Event={{ Activated: trigger ? fold!.toggle : onActivate }}
      {...colors(s, over)}
      {...label(s, over)}
      AutoButtonColor={false}
      Position={grouped ? new UDim2() : s.pos}
      Size={grouped ? full : s.size}
      Change={{
        GuiState: (n) => {
          const down = n.GuiState === Enum.GuiState.Press;
          hover(down || n.GuiState === Enum.GuiState.Hover);
          if (grouped) press(down);
        },
      }}
    >
      <Decor s={s} />
      <Hot.Provider value={over}>{children}</Hot.Provider>
    </textbutton>
  );
  if (!grouped) return button;
  return (
    <canvasgroup
      Position={s.pos}
      Size={s.size}
      BackgroundTransparency={1}
      GroupTransparency={pressed.map((on) => (on ? s.pressFade! : 0))}
    >
      {button}
    </canvasgroup>
  );
}
