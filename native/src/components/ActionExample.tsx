import { CopyLink, ManualCopy } from "./Clipboard";
import React from "@rbxts/react";
import { LinkHandler } from "./Joined";
import { Rule, Decor, Glyph, Hot, label } from "./Selection";
import { useMotion, full } from "./shared";

interface ExampleProps {
  kind: "static" | "toggle" | "link" | "timed" | "remove" | "copy";
  copy?: string;
  href?: string;
  delay?: number;
  render: (activate: () => void, on: boolean) => React.Element;
}
export function ActionExample(props: ExampleProps) {
  if (props.kind === "copy") return <CopyAction {...props} />;
  return <BasicAction {...props} />;
}

function CopyAction({ copy, delay, render }: ExampleProps) {
  const write = React.useContext(CopyLink);
  const [revision, set] = React.useState(0);
  React.useEffect(() => {
    if (revision <= 0) return;
    let pending = true;
    const timer = task.delay(delay!, () => {
      pending = false;
      set(0);
    });
    return () => {
      if (pending) task.cancel(timer);
    };
  }, [revision, delay]);
  if (revision < 0) return <ManualCopy value={copy!} close={() => set(0)} />;
  return render(() => {
    if (write?.(copy!)) set((old) => old + 1);
    else set(-1);
  }, revision > 0);
}

function BasicAction({ kind, href, delay, render }: ExampleProps) {
  const [on, set] = React.useState(false);
  const follow = React.useContext(LinkHandler);
  React.useEffect(() => {
    if (!on || delay === undefined) return;
    let pending = true;
    const timer = task.delay(delay, () => {
      pending = false;
      set(false);
    });
    return () => {
      if (pending) task.cancel(timer);
    };
  }, [on, delay]);
  if (kind === "remove" && on) return <></>;
  return render(() => {
    if (href !== undefined) follow(href);
    else if (kind === "toggle") set((old) => !old);
    else if (kind === "timed" || kind === "remove") set(true);
  }, on);
}

export function ActionButton({
  stack,
  s,
  name,
  order,
  down,
  activate,
  disabled,
  children,
}: React.PropsWithChildren<{
  s: Rule;
  name: string;
  order?: number;
  stack?: number;
  down: Rule;
  activate: () => void;
  disabled: boolean;
}>) {
  const [state, change] = React.useBinding<Enum.GuiState>(Enum.GuiState.Idle);
  const over = React.useMemo(
    () =>
      state.map((v) => v === Enum.GuiState.Hover || v === Enum.GuiState.Press),
    [state],
  );
  const color = state.map((v) =>
    v === Enum.GuiState.Press
      ? down.hot
      : v === Enum.GuiState.Hover
        ? s.hot
        : s.base,
  );
  return (
    <textbutton
      key={name}
      ZIndex={stack}
      LayoutOrder={order}
      Size={s.size}
      Position={s.pos}
      {...label(s)}
      AutoButtonColor={false}
      Interactable={!disabled}
      BackgroundColor3={color.map((p) => p.bg)}
      BackgroundTransparency={color.map((p) => p.bt)}
      TextColor3={color.map((p) => p.fg)}
      TextTransparency={color.map((p) => p.ft)}
      BorderSizePixel={0}
      Event={{ Activated: activate }}
      Change={{ GuiState: (n) => change(n.GuiState) }}
    >
      <Decor
        s={s}
        held={
          s.rim || s.pressedRim
            ? state.map((v) => v === Enum.GuiState.Press)
            : undefined
        }
      />
      <Hot.Provider value={over}>{children}</Hot.Provider>
    </textbutton>
  );
}

export function MotionIcon({ s, angle }: { s: Rule; angle: number }) {
  const rotate = useMotion(angle, s);
  const y = useMotion(s.motionY ?? 0, s);
  return (
    <frame
      BackgroundTransparency={1}
      Size={full}
      Position={y.map((v) => UDim2.fromOffset(0, v))}
    >
      <Glyph s={s} rotation={rotate} />
    </frame>
  );
}
