import React from "@rbxts/react";
import {
  Choice,
  Context,
  Edges,
  Placement,
  center,
  fill,
  useChoice,
  useMotion,
  useTextWidth,
} from "./shared";

interface Item {
  value: string;
  label: string;
  content: string;
  disabled?: boolean;
}
interface PanelProps extends Placement, Choice<string> {
  items: Item[];
}
function Tab({
  it,
  active,
  order,
  measure,
  click,
}: {
  it: Item;
  active: boolean;
  order: number;
  measure: () => void;
  click: () => void;
}) {
  const t = React.useContext(Context);
  const tab = t.tabsTab;
  const width = useTextWidth(it.label, tab);
  const pad = new UDim(0, tab.x + tab.stroke.Thickness);
  return (
    <textbutton
      LayoutOrder={order}
      Text={it.label}
      Interactable={!it.disabled}
      {...(active ? tab : t.inactive).label}
      BackgroundTransparency={1}
      AutomaticSize={width ? Enum.AutomaticSize.None : Enum.AutomaticSize.X}
      Size={UDim2.fromOffset(width ?? 0, tab.height)}
      AutoButtonColor={false}
      Change={{ AbsoluteSize: measure, AbsolutePosition: measure }}
      Event={{ Activated: click }}
    >
      <uipadding PaddingLeft={pad} PaddingRight={pad} />
    </textbutton>
  );
}
export function Tabs(props: PanelProps) {
  const t = React.useContext(Context);
  const [selected, choose] = useChoice(props, props.items[0].value);
  const item = props.items.find((it) => it.value === selected);
  const [bounds, setBounds] = React.useState(new Vector2());
  const list = t.tabsList,
    tab = t.tabsTab;
  const x = useMotion(bounds.X, t.tabIndicator);
  const width = useMotion(bounds.Y, t.tabIndicator);
  const ref = React.useRef<Frame>();
  function measure() {
    const row = ref.current;
    const target = row?.FindFirstChild(selected) as TextButton | undefined;
    if (row && target) {
      const px = target.AbsolutePosition.X - row.AbsolutePosition.X;
      if (px !== bounds.X || target.AbsoluteSize.X !== bounds.Y)
        setBounds(new Vector2(px, target.AbsoluteSize.X));
    }
  }
  React.useLayoutEffect(measure, [selected, t, props.items]);
  return (
    <frame
      BackgroundTransparency={1}
      LayoutOrder={props.order}
      AutomaticSize={Enum.AutomaticSize.Y}
      Size={new UDim2(props.width ?? fill, new UDim())}
    >
      <frame
        key="List"
        {...list.surface}
        AutomaticSize={Enum.AutomaticSize.X}
        Size={UDim2.fromOffset(list.x * 2, list.height)}
      >
        <Edges style={list} />
        <uipadding PaddingRight={new UDim(0, list.x)} />
        <frame
          key="Indicator"
          {...t.tabIndicator.surface}
          Position={x.map((v) => UDim2.fromOffset(v + list.x, list.y))}
          Size={width.map((v) => UDim2.fromOffset(v, tab.height))}
        >
          <Edges style={t.tabIndicator} />
        </frame>
        <frame
          key="Buttons"
          ref={ref}
          BackgroundTransparency={1}
          Position={UDim2.fromOffset(list.x, list.y)}
          AutomaticSize={Enum.AutomaticSize.X}
          Size={UDim2.fromOffset(list.x, tab.height)}
        >
          <uilistlayout
            FillDirection={Enum.FillDirection.Horizontal}
            SortOrder={Enum.SortOrder.LayoutOrder}
            Padding={new UDim(0, list.gap)}
          />
          {props.items.map((it, i) => (
            <Tab
              key={it.value}
              it={it}
              order={i}
              active={it === item}
              measure={measure}
              click={() => choose(it.value)}
            />
          ))}
        </frame>
      </frame>
      <textlabel
        key="Content"
        {...t.fieldDescription.label}
        BackgroundTransparency={1}
        Text={item?.content ?? ""}
        TextWrapped
        AutomaticSize={Enum.AutomaticSize.Y}
        TextXAlignment={Enum.TextXAlignment.Center}
        Position={UDim2.fromOffset(0, list.height + t.tabs.gap)}
        Size={new UDim2(1, 0, 0, t.fieldDescription.line + 32)}
      />
    </frame>
  );
}

function Row({
  item,
  open,
  click,
  order,
  last,
}: {
  item: Item;
  open: boolean;
  click: () => void;
  order: number;
  last: boolean;
}) {
  const t = React.useContext(Context);
  const trigger = t.accordionTrigger,
    panel = t.accordionPanel,
    icon = t.accordionIndicator;
  const border = last ? 0 : t.accordionItem.bottom;
  const [height, setHeight] = React.useState(panel.line);
  const [title, setTitle] = React.useState(trigger.line);
  const header = title + 2 * trigger.y;
  const amount = useMotion(open ? 1 : 0, panel);
  const panelHeight = height + t.panelInner.pb;
  return (
    <frame
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={amount.map(
        (f) => new UDim2(1, 0, 0, header + panelHeight * f + border),
      )}
    >
      <textbutton
        key="Trigger"
        Text=""
        BackgroundTransparency={1}
        Interactable={!item.disabled}
        Size={new UDim2(1, 0, 0, header)}
        Event={{ Activated: click }}
      >
        <textlabel
          {...trigger.label}
          Text={item.label}
          BackgroundTransparency={1}
          TextWrapped
          AutomaticSize={Enum.AutomaticSize.Y}
          TextXAlignment={Enum.TextXAlignment.Left}
          Position={UDim2.fromOffset(0, trigger.y)}
          Size={new UDim2(1, -icon.width - trigger.gap, 0, trigger.line)}
          Change={{
            TextBounds: (n) => setTitle(math.max(trigger.line, n.TextBounds.Y)),
          }}
        />
        <frame
          AnchorPoint={center}
          Position={
            new UDim2(1, -icon.width / 2, 0, trigger.y + trigger.line / 2)
          }
          Rotation={amount.map((f) => 180 * f)}
          Size={UDim2.fromOffset(icon.width, icon.height)}
          BackgroundTransparency={1}
        >
          {[-1, 1].map((d) => (
            <frame
              key={tostring(d)}
              BorderSizePixel={0}
              AnchorPoint={center}
              Position={UDim2.fromScale(0.5 + d * 0.13, 0.5)}
              Rotation={-45 * d}
              Size={new UDim2(0.4, 0, 0, 1)}
              BackgroundColor3={icon.label.TextColor3}
              BackgroundTransparency={1 - icon.opacity}
            />
          ))}
        </frame>
      </textbutton>
      <frame
        key="Panel"
        ClipsDescendants
        BackgroundTransparency={1}
        Position={UDim2.fromOffset(0, header)}
        Size={amount.map((f) => new UDim2(1, 0, 0, panelHeight * f))}
      >
        <textlabel
          {...panel.label}
          Text={item.content}
          BackgroundTransparency={1}
          TextWrapped
          TextXAlignment={Enum.TextXAlignment.Left}
          AutomaticSize={Enum.AutomaticSize.Y}
          Size={new UDim2(1, 0, 0, panel.line)}
          Change={{
            TextBounds: (n) => setHeight(math.max(panel.line, n.TextBounds.Y)),
          }}
        />
      </frame>
      {!last && (
        <frame
          BackgroundColor3={t.accordionItem.stroke.Color}
          BackgroundTransparency={t.accordionItem.stroke.Transparency}
          Position={new UDim2(0, 0, 1, -border)}
          Size={new UDim2(1, 0, 0, border)}
          BorderSizePixel={0}
        />
      )}
    </frame>
  );
}
export function Accordion(props: PanelProps) {
  const [value, choose] = useChoice(props, "");
  return (
    <frame
      LayoutOrder={props.order}
      BackgroundTransparency={1}
      Size={new UDim2(props.width ?? fill, new UDim())}
      AutomaticSize={Enum.AutomaticSize.Y}
    >
      <uilistlayout SortOrder={Enum.SortOrder.LayoutOrder} />
      {props.items.map((item, i) => (
        <Row
          key={item.value}
          item={item}
          order={i}
          last={i === props.items.size() - 1}
          open={value === item.value}
          click={() => choose(item.value === value ? "" : item.value)}
        />
      ))}
    </frame>
  );
}

export interface ToastMessage {
  title: string;
  description?: string;
  timeout?: number;
}
interface Entry extends ToastMessage {
  id: number;
  open: boolean;
}

export function useToasts(limit = 3) {
  assert(
    limit > 0 && limit % 1 === 0,
    "Toast limit must be a positive integer",
  );
  const serial = React.useRef(0);
  const [entries, setEntries] = React.useState<Entry[]>([]);
  const push = React.useCallback(
    (message: ToastMessage) => {
      const entry = { ...message, id: ++serial.current, open: true };
      setEntries((previous) => {
        const list = [entry, ...previous];
        while (list.size() > limit) list.pop();
        return list;
      });
      return entry.id;
    },
    [limit],
  );
  function dismiss(id: number) {
    setEntries((previous) =>
      previous.map((item) =>
        item.id === id ? { ...item, open: false } : item,
      ),
    );
  }
  function remove(id: number) {
    setEntries((previous) => previous.filter((item) => item.id !== id));
  }
  return { push, dismiss, remove, entries };
}

function toastHeight(
  t: React.ContextType<typeof Context>,
  description?: string,
) {
  return (
    t.toast.height -
    (description === undefined ? t.toastDescription.line + t.toastText.gap : 0)
  );
}

export function ToastStack({
  manager,
}: {
  manager: ReturnType<typeof useToasts>;
}) {
  const t = React.useContext(Context);
  let offset = 0;
  return (
    <frame BackgroundTransparency={1} Size={UDim2.fromScale(1, 1)} ZIndex={100}>
      {manager.entries.map((item, index) => {
        const y = offset;
        if (item.open)
          offset += toastHeight(t, item.description) + t.toastInner.y;
        return (
          <Toast
            key={`Toast${item.id}`}
            {...item}
            offset={y}
            index={index}
            onDismiss={() => manager.dismiss(item.id)}
            onExited={() => manager.remove(item.id)}
          />
        );
      })}
    </frame>
  );
}

export function Toast({
  title,
  description,
  open,
  onDismiss,
  timeout = 5000,
  offset = 0,
  index = 0,
  onExited,
}: ToastMessage & {
  open: boolean;
  onDismiss?: () => void;
  offset?: number;
  index?: number;
  onExited?: () => void;
}) {
  const t = React.useContext(Context);
  const s = t.toast,
    content = t.toastInner,
    view = t.toastViewport;
  const amount = useMotion(open ? 1 : 0, s, 0);
  const shift = useMotion(offset, s);
  const exit = React.useRef(onExited);
  exit.current = onExited;
  React.useEffect(() => {
    if (open || !exit.current) return;
    const timer = task.delay(s.duration, () => exit.current?.());
    return () => {
      if (coroutine.status(timer) !== "dead") task.cancel(timer);
    };
  }, [open, s.duration]);
  const dismiss = React.useRef(onDismiss);
  dismiss.current = onDismiss;
  React.useEffect(() => {
    if (!open || timeout <= 0) return;
    const timer = task.delay(timeout / 1000, () => dismiss.current?.());
    return () => {
      if (coroutine.status(timer) !== "dead") task.cancel(timer);
    };
  }, [open, timeout, title, description]);
  const height = toastHeight(t, description);
  const pad = content.x + s.stroke.Thickness;
  return (
    <canvasgroup
      {...s.surface}
      AnchorPoint={new Vector2(1, 1)}
      ZIndex={100 - index}
      GroupTransparency={amount.map((f) => 1 - f)}
      Position={React.joinBindings({ amount, shift }).map(
        ({ amount: f, shift: y }) =>
          new UDim2(1, -view.right, 1, height - f * (height + view.right + y)),
      )}
      Size={new UDim2(1, -2 * view.right, 0, height)}
    >
      <uisizeconstraint MaxSize={new Vector2(view.width, height)} />
      <Edges style={s} />
      {/* CanvasGroup.Active alone still lets underlying GuiButtons activate. */}
      <textbutton
        key="InputBlocker"
        Text=""
        BackgroundTransparency={1}
        AutoButtonColor={false}
        Selectable={false}
        Size={UDim2.fromScale(1, 1)}
        ZIndex={0}
      />
      {onExited !== undefined && (
        <textbutton
          key="Close"
          Text="×"
          {...t.toastDescription.label}
          BackgroundTransparency={1}
          AnchorPoint={new Vector2(1, 0)}
          Position={new UDim2(1, -4, 0, 4)}
          Size={UDim2.fromOffset(28, 28)}
          Event={{ Activated: () => dismiss.current?.() }}
        />
      )}
      <textlabel
        {...t.toastTitle.label}
        Text={title}
        BackgroundTransparency={1}
        TextXAlignment={Enum.TextXAlignment.Left}
        Position={UDim2.fromOffset(pad, content.y + s.stroke.Thickness)}
        Size={
          new UDim2(1, -2 * pad - (onExited ? 24 : 0), 0, t.toastTitle.line)
        }
        TextTruncate={Enum.TextTruncate.AtEnd}
      />
      {description !== undefined && (
        <textlabel
          {...t.toastDescription.label}
          Text={description}
          BackgroundTransparency={1}
          TextXAlignment={Enum.TextXAlignment.Left}
          Position={UDim2.fromOffset(
            pad,
            height - content.pb - s.stroke.Thickness - t.toastDescription.line,
          )}
          Size={new UDim2(1, -2 * pad, 0, t.toastDescription.line)}
        />
      )}
    </canvasgroup>
  );
}
