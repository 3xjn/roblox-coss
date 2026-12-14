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
        {...t.tabsContent.label}
        BackgroundTransparency={1}
        Text={item?.content ?? ""}
        TextWrapped
        AutomaticSize={Enum.AutomaticSize.Y}
        TextXAlignment={Enum.TextXAlignment.Left}
        Position={UDim2.fromOffset(0, list.height + t.tabs.gap)}
        Size={new UDim2(1, 0, 0, t.tabsContent.line)}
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

export function Toast({
  title,
  description,
  open,
  onDismiss,
  timeout = 5000,
}: {
  title: string;
  description?: string;
  open: boolean;
  onDismiss?: () => void;
  timeout?: number;
}) {
  const t = React.useContext(Context);
  const s = t.toast,
    content = t.toastInner,
    view = t.toastViewport;
  const amount = useMotion(open ? 1 : 0, s, 0);
  const dismiss = React.useRef(onDismiss);
  dismiss.current = onDismiss;
  React.useEffect(() => {
    if (!open || timeout <= 0) return;
    const timer = task.delay(timeout / 1000, () => dismiss.current?.());
    return () => {
      if (coroutine.status(timer) !== "dead") task.cancel(timer);
    };
  }, [open, timeout, title, description]);
  const height =
    s.height -
    (description === undefined ? t.toastDescription.line + t.toastText.gap : 0);
  const pad = content.x + s.stroke.Thickness;
  return (
    <canvasgroup
      {...s.surface}
      AnchorPoint={new Vector2(1, 1)}
      ZIndex={100}
      GroupTransparency={amount.map((f) => 1 - f)}
      Position={amount.map(
        (f) => new UDim2(1, -view.right, 1, height - f * (height + view.right)),
      )}
      Size={new UDim2(1, -2 * view.right, 0, height)}
    >
      <uisizeconstraint MaxSize={new Vector2(view.width, height)} />
      <Edges style={s} />
      <textlabel
        {...t.toastTitle.label}
        Text={title}
        BackgroundTransparency={1}
        TextXAlignment={Enum.TextXAlignment.Left}
        Position={UDim2.fromOffset(pad, content.y + s.stroke.Thickness)}
        Size={new UDim2(1, -2 * pad, 0, t.toastTitle.line)}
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
