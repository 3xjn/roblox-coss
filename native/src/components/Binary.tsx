import React from "@rbxts/react";
import { Hot, Rule } from "./Selection";
import { full, useMotion } from "./shared";

interface Controller {
  disabled: boolean;
  activate: () => void;
  hover: (on: boolean) => void;
  press?: (on: boolean) => void;
  down: boolean;
}
const Owner = React.createContext<Controller>(undefined!);

// A single control owns its associated labels. Only activation or crossing a
// measured layout breakpoint needs to change which JSX props are selected.
export function Binary({
  initial,
  disabled,
  stretch,
  rules,
  order,
  render,
}: {
  initial: boolean;
  disabled: boolean;
  stretch: boolean;
  rules: Rule[];
  order?: number;
  render: (
    index: number,
    checked: boolean,
    changed: boolean,
  ) => React.ReactNode;
}) {
  const [checked, setChecked] = React.useState(initial);
  const [over, hover] = React.useBinding(false);
  const [down, press] = React.useState(false);
  const [width, update] = React.useState(math.huge);
  const stride = disabled ? 1 : 2;
  const responsive = rules.size() > stride;
  const slotFor = (w: number) => {
    let i = rules.size() - stride;
    while (i > 0 && w < rules[i].min!) i -= stride;
    return i;
  };
  const changed = initial !== checked;
  const index = slotFor(width) + (changed ? 1 : 0);
  const host = React.useRef<Frame>();
  const measure = (node: Frame) => {
    const w = node.AbsoluteSize.X;
    if (w > 0 && slotFor(w) !== slotFor(width)) update(w);
  };
  React.useLayoutEffect(() => {
    if (host.current) update(host.current.AbsoluteSize.X);
  }, [rules]);
  const element = (
    <Owner.Provider
      value={{
        disabled,
        hover,
        press: stretch ? press : undefined,
        down,
        activate: () => {
          if (!disabled) setChecked((v) => !v);
        },
      }}
    >
      <Hot.Provider value={over}>
        {render(index, checked, changed)}
      </Hot.Provider>
    </Owner.Provider>
  );
  if (!responsive) return element;
  return (
    <frame
      ref={host}
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={new UDim2(1, 0, 0, rules[index].size.Y.Offset)}
      Change={{ AbsoluteSize: measure }}
    >
      {element}
    </frame>
  );
}

export function Hit() {
  const ctrl = React.useContext(Owner);
  const previous = React.useRef(false);
  return (
    <textbutton
      key="Hit"
      Size={full}
      Text=""
      BackgroundTransparency={1}
      AutoButtonColor={false}
      Interactable={!ctrl.disabled}
      Selectable={!ctrl.disabled}
      Event={{ Activated: ctrl.activate }}
      Change={{
        GuiState: (node) => {
          const held = node.GuiState === Enum.GuiState.Press;
          ctrl.hover(held || node.GuiState === Enum.GuiState.Hover);
          if (held !== previous.current) {
            previous.current = held;
            ctrl.press?.(held);
          }
        },
      }}
    />
  );
}

type Props = { name: string; s: Rule; order?: number };
export function Track({
  name,
  s,
  alternate,
  changed,
  order,
  children,
}: React.PropsWithChildren<Props & { alternate?: Rule; changed: boolean }>) {
  const f = useMotion(changed ? 1 : 0, s);
  const a = changed ? alternate!.base : s.base;
  const b = changed ? s.base : (alternate ?? s).base;
  return (
    <frame
      key={name}
      LayoutOrder={order}
      Position={s.pos}
      Size={s.size}
      BorderSizePixel={0}
      BackgroundColor3={f.map((t) => a.bg.Lerp(b.bg, t))}
      BackgroundTransparency={f.map((t) => a.bt + (b.bt - a.bt) * t)}
    >
      <uicorner CornerRadius={new UDim(0, s.radius)} />
      {children}
    </frame>
  );
}

export function Thumb({ s, name }: Props) {
  const { down } = React.useContext(Owner);
  const pressed = s.press!;
  const [held, setHeld] = React.useState(false);
  React.useEffect(() => {
    if (!down) {
      setHeld(false);
      return;
    }
    let pending = true;
    const timer = task.delay(pressed.delay, () => {
      pending = false;
      setHeld(true);
    });
    return () => {
      if (pending) task.cancel(timer);
    };
  }, [down, pressed.delay]);
  const timing = React.useMemo(
    () => ({ curve: s.curve, duration: pressed.duration }),
    [s],
  );
  const scale = useMotion(held ? 1 : 0, timing);
  const x = useMotion(s.pos.X.Offset, s);
  const pos = React.joinBindings({ x, scale }).map(
    ({ x, scale }) =>
      new UDim2(0, x + (pressed.x - s.pos.X.Offset) * scale, 0, s.pos.Y.Offset),
  );
  return (
    <frame
      key={name}
      Position={pos}
      Size={scale.map((f) =>
        s.size.Lerp(UDim2.fromOffset(pressed.width, s.size.Y.Offset), f),
      )}
      BorderSizePixel={0}
      BackgroundColor3={s.base.bg}
      BackgroundTransparency={s.base.bt}
    >
      <uicorner CornerRadius={new UDim(0, s.radius)} />
    </frame>
  );
}
