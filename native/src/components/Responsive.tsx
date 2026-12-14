import React from "@rbxts/react";
import { BelowMd, full } from "./shared";
import { Rule, Decor, Hot, colors, label } from "./Selection";

// Slots are grouped by viewport condition and then by minimum container width.
// Only crossing a boundary changes the selected JSX properties.
export function Responsive({
  rules,
  order,
  render,
}: {
  rules: Rule[];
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
      Size={new UDim2(1, 0, 0, rules[index].size.Y.Offset)}
      Change={{ AbsoluteSize: resize }}
    >
      {render(index)}
    </frame>
  );
}

// The upstream display examples include buttons without click handlers.
// Preserve their pointer feedback without inventing a gallery action.
export function DisplayButton({
  s,
  children,
}: React.PropsWithChildren<{ s: Rule }>) {
  const [over, hover] = React.useBinding(false);
  const [pressed, press] = React.useBinding(false);
  const grouped = (s.pressFade ?? 0) > 0;
  const button = (
    <textbutton
      key="Button"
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
