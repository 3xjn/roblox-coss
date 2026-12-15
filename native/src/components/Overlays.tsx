import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  Context,
  PageActive,
  useButtonPaint,
  Edges,
  center,
  full,
  fill,
  useTextWidth,
  useMotion,
} from "./shared";
import { Action, Copy, Stack, Row } from "./Parts";
import { Button } from "./Controls";
import {
  PSheet1,
  PSheet2,
  PSheet3,
  PDrawer1,
  PDrawer2,
  PDrawer3,
  PDrawer4,
  PDrawer5,
  PDrawer6,
  PDrawer7,
  PDrawer8,
  PDrawer12,
  PDrawer13,
  PDrawer14,
  PDialog3,
  PDialog2,
  PDialog4,
  PDrawer9,
  PDrawer10,
  PDrawer11,
  PDrawer15,
  PComposer3,
  PDialog5,
  PDialog1,
  PDialog6,
  PAlertDialog1,
  PAlertDialog2,
  PPreviewCard1,
} from "./generated/examples";

import { Popover3, Popover4 } from "./generated/joined";
import { PPopover1, PPopover2 } from "./generated/fields";

type Kind = "dialog" | "alert" | "drawer" | "sheet" | "popup" | "tooltip";
interface OverlayProps extends React.PropsWithChildren<{}> {
  kind: Kind;
  anchor: GuiObject;
  dismiss: () => void;
  height: number;
  width?: number;
}
export function Overlay({
  kind,
  anchor,
  dismiss,
  height,
  width = 340,
  children,
}: OverlayProps) {
  const t = React.useContext(Context);
  const [rect, setRect] = React.useState(
    new Vector3(
      anchor.AbsolutePosition.X,
      anchor.AbsolutePosition.Y,
      anchor.AbsoluteSize.Y,
    ),
  );
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [screen, setScreen] = React.useState(camera.ViewportSize);
  const close = React.useRef(dismiss);
  close.current = dismiss;
  React.useEffect(() => {
    function measure() {
      setRect(
        new Vector3(
          anchor.AbsolutePosition.X,
          anchor.AbsolutePosition.Y,
          anchor.AbsoluteSize.Y,
        ),
      );
    }
    const connections = [
      camera
        .GetPropertyChangedSignal("ViewportSize")
        .Connect(() => setScreen(camera.ViewportSize)),
      anchor.GetPropertyChangedSignal("AbsolutePosition").Connect(measure),
      anchor.GetPropertyChangedSignal("AbsoluteSize").Connect(measure),
      game.GetService("UserInputService").InputBegan.Connect((input) => {
        if (
          input.KeyCode === Enum.KeyCode.Escape ||
          input.KeyCode === Enum.KeyCode.ButtonB
        )
          close.current();
      }),
    ];
    return () => connections.forEach((c) => c.Disconnect());
  }, [anchor, camera]);
  const popup = kind === "popup" || kind === "tooltip";
  const sheet = kind === "sheet",
    drawer = kind === "drawer";
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const w = math.min(width, math.max(0, screen.X - 24)),
    h = math.min(height, screen.Y - 24);
  const x = math.clamp(rect.X + inset.X, 12, math.max(12, screen.X - w - 12));
  const top = rect.Y + inset.Y;
  const y = math.clamp(
    top + rect.Z + h + 16 < screen.Y ? top + rect.Z + 6 : top - h - 6,
    12,
    math.max(12, screen.Y - h - 12),
  );
  const motion = useMotion(1, t.accordionPanel, 0);
  const position = motion.map((f) =>
    popup
      ? UDim2.fromOffset(x, y + 4 * (1 - f))
      : sheet
        ? new UDim2(1, (1 - f) * w, 0.5, 0)
        : drawer
          ? new UDim2(0.5, 0, 1, h * (1 - f))
          : new UDim2(0.5, 0, 0.5, 10 * (1 - f)),
  );
  const pad = new UDim(0, kind === "tooltip" ? 10 : 14);
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      {kind !== "tooltip" && (
        <textbutton
          key="Backdrop"
          AutoButtonColor={false}
          Text=""
          Size={full}
          BorderSizePixel={0}
          BackgroundColor3={new Color3()}
          BackgroundTransparency={popup ? 1 : 0.45}
          Event={{
            Activated: () => {
              if (kind !== "alert") dismiss();
            },
          }}
        />
      )}
      <frame
        key="Surface"
        {...t.toast.surface}
        ZIndex={2}
        Size={
          sheet
            ? new UDim2(0, w, 1, 0)
            : drawer
              ? new UDim2(1, 0, 0, h)
              : UDim2.fromOffset(w, h)
        }
        AnchorPoint={
          popup
            ? new Vector2()
            : sheet
              ? new Vector2(1, 0.5)
              : drawer
                ? new Vector2(0.5, 1)
                : center
        }
        Position={position}
        Active
      >
        <Edges style={t.toast} />
        <uipadding
          PaddingTop={pad}
          PaddingBottom={pad}
          PaddingLeft={pad}
          PaddingRight={pad}
        />
        <uilistlayout
          SortOrder={Enum.SortOrder.LayoutOrder}
          Padding={new UDim(0, 8)}
        />
        {children}
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}

interface TriggerProps extends React.PropsWithChildren<{}> {
  label: string;
  kind: Kind;
  height: number;
  width?: number;
  hover?: boolean;
  context?: boolean;
  render: (dismiss: () => void) => React.ReactNode;
}
function Trigger({
  label,
  kind,
  height,
  width,
  hover,
  context,
  render,
}: TriggerProps) {
  const t = React.useContext(Context);
  const [node, setNode] = React.useState<TextButton>();
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active && node) setNode(undefined);
  }, [active, node]);
  const dismiss = () => setNode(undefined);
  const s = kind === "alert" ? t.destructive_outlineButton : t.outline;
  const { paint, hot } = useButtonPaint(
    s,
    kind === "alert" ? t.destructive_outlinePressed : t.outlinePressed,
  );
  const natural = useTextWidth(label, t.outline);
  return (
    <textbutton
      {...s.surface}
      {...(context ? t.accordionPanel : s).label}
      {...(context ? { BackgroundTransparency: 1 } : paint)}
      Text={label}
      Size={
        context
          ? new UDim2(1, 0, 0, 128)
          : UDim2.fromOffset(natural ?? s.width, s.height)
      }
      AutoButtonColor={false}
      Event={{
        MouseEnter: (n) => {
          if (hover) setNode(n);
        },
        MouseLeave: () => {
          if (hover) dismiss();
        },
        Activated: (n, input) => {
          if (
            !context ||
            input.UserInputType !== Enum.UserInputType.MouseButton1
          )
            setNode(n);
        },
        MouseButton2Click: (n) => {
          if (context) setNode(n);
        },
      }}
    >
      {context ? (
        <frame Size={full} BackgroundTransparency={1}>
          <uicorner CornerRadius={s.corner} />
          <uistroke {...s.stroke} Transparency={0.94} />
        </frame>
      ) : (
        <Edges style={s} hot={hot} />
      )}
      {node !== undefined && (
        <Overlay
          anchor={node}
          kind={kind}
          dismiss={dismiss}
          height={height}
          width={width}
        >
          {render(dismiss)}
        </Overlay>
      )}
    </textbutton>
  );
}

interface DialogProps {
  label: string;
  title: string;
  description: string;
  confirm?: Action;
}
function Modal({ kind, options }: { kind: Kind; options: DialogProps }) {
  const { label, title, description, confirm } = options;
  return (
    <Trigger
      label={label}
      kind={kind}
      width={390}
      height={144}
      render={(dismiss) => (
        <>
          <Copy text={title} />
          <Copy order={1} muted text={description} wrap />
          <Row order={2}>
            <Button
              key="Cancel"
              text={confirm ? "Cancel" : "Close"}
              variant="outline"
              onClick={dismiss}
            />
            {confirm !== undefined && (
              <Button
                key="Confirm"
                text={confirm.label}
                disabled={confirm.disabled}
                variant={kind === "alert" ? "destructive" : "default"}
                order={1}
                onClick={() => {
                  dismiss();
                  confirm.run();
                }}
              />
            )}
          </Row>
        </>
      )}
    />
  );
}
export function Dialog(
  props:
    | DialogProps
    | {
        variant?: "default" | "bare" | "terms" | "nested" | "compose" | "menu";
      },
) {
  if ("label" in props) return <Modal kind="dialog" options={props} />;
  if (props.variant === "nested") return <PDialog3 />;
  if (props.variant === "compose") return <PDialog4 />;
  if (props.variant === "menu") return <PDialog2 />;
  if (props.variant === "terms") return <PDialog5 />;
  return props.variant === "bare" ? <PDialog6 /> : <PDialog1 />;
}
export function AlertDialog(
  props: DialogProps | { variant?: "default" | "bare" },
) {
  if ("label" in props) return <PAlertDialog1 options={props} />;
  return props.variant === "bare" ? <PAlertDialog2 /> : <PAlertDialog1 />;
}
const drawers = {
  default: PDrawer1,
  plain: PDrawer2,
  right: PDrawer3,
  inset: PDrawer4,
  straight: PDrawer5,
  scroll: PDrawer6,
  nested: PDrawer7,
  nestedInset: PDrawer8,
  responsive: PDrawer12,
  responsiveMenu: PDrawer13,
  swipe: PDrawer14,
  snap: PDrawer9,
  profile: PDrawer10,
  menu: PDrawer11,
  chat: PDrawer15,
  composer: PComposer3,
};
export function Drawer(
  props: DialogProps | { variant?: keyof typeof drawers },
) {
  if ("label" in props) return <Modal kind="drawer" options={props} />;
  const Demo = drawers[props.variant ?? "default"];
  return <Demo />;
}
export function Sheet(
  props: DialogProps | { variant?: "default" | "inset" | "sides" },
) {
  if ("label" in props) return <Modal kind="sheet" options={props} />;
  if (props.variant === "sides") return <PSheet3 />;
  return props.variant === "inset" ? <PSheet2 /> : <PSheet1 />;
}

interface MenuProps {
  label: string;
  actions: Action[];
}
function Actions({
  label,
  actions,
  context,
}: MenuProps & { context?: boolean }) {
  const t = React.useContext(Context);
  return (
    <Trigger
      label={label}
      kind="popup"
      width={216}
      height={20 + actions.size() * (t.button.height + 8)}
      context={context}
      render={(dismiss) =>
        actions.map((a, i) => (
          <Button
            key={a.label}
            width={fill}
            order={i}
            variant="ghost"
            disabled={a.disabled}
            text={a.label}
            onClick={() => {
              dismiss();
              a.run();
            }}
          />
        ))
      }
    />
  );
}
export function Menu(props: MenuProps) {
  return <Actions {...props} />;
}
export function ContextMenu(props: MenuProps) {
  return <Actions {...props} context />;
}
export function Popover(
  props:
    | React.PropsWithChildren<{ label: string; height?: number }>
    | { variant?: "feedback" | "notifications" | "booking" | "shared" },
) {
  if (!("label" in props)) {
    if (props.variant === "shared") return <Popover3 />;
    if (props.variant === "booking") return <Popover4 />;
    return props.variant === "notifications" ? <PPopover2 /> : <PPopover1 />;
  }
  const { label, children, height = 144 } = props;
  return (
    <Trigger
      label={label}
      kind="popup"
      height={height}
      render={() => children}
    />
  );
}
export function Tooltip({ label, text }: { label: string; text: string }) {
  return (
    <Trigger
      label={label}
      kind="tooltip"
      height={44}
      width={230}
      hover
      render={() => <Copy text={text} />}
    />
  );
}
export function PreviewCard({
  label,
  children,
}: React.PropsWithChildren<{ label?: string }>) {
  if (label === undefined) return <PPreviewCard1 />;
  return (
    <Trigger
      label={label}
      kind="tooltip"
      height={110}
      width={280}
      hover
      render={() => <Stack>{children}</Stack>}
    />
  );
}
