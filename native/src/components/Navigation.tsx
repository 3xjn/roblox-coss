import React from "@rbxts/react";
import {
  ScrollArea1,
  ScrollArea2,
  ScrollArea3,
  ScrollArea4,
  ScrollArea5,
} from "./generated/selections";
import { Choice, Context, Edges, Placement, fill, useChoice } from "./shared";
import { Action, Children, Copy, Options, Row, Stack, useSet } from "./Parts";
import { Button, Separator } from "./Controls";

export function Group({
  children,
  order,
  bordered = false,
}: Children & { bordered?: boolean }) {
  const t = React.useContext(Context);
  if (bordered)
    return (
      <frame
        LayoutOrder={order}
        Size={new UDim2(1, 0, 0, t.outline.height)}
        {...t.outline.surface}
      >
        <Edges style={t.outline} />
        <Row gap={0}>{children}</Row>
      </frame>
    );
  return (
    <Row gap={0} order={order}>
      {children}
    </Row>
  );
}
export function Toolbar({
  actions = [],
  children,
}: {
  actions?: Action[];
  children?: React.ReactNode;
}) {
  const t = React.useContext(Context);
  return (
    <frame Size={new UDim2(1, 0, 0, 42)} {...t.toolbar.surface}>
      <Edges style={t.toolbar} />
      <frame
        Size={new UDim2(1, -10, 1, -10)}
        Position={UDim2.fromOffset(5, 5)}
        BackgroundTransparency={1}
      >
        <uilistlayout
          FillDirection={Enum.FillDirection.Horizontal}
          Padding={new UDim(0, 4)}
          SortOrder={Enum.SortOrder.LayoutOrder}
          VerticalAlignment={Enum.VerticalAlignment.Center}
        />
        {actions.map((a, i) => (
          <Button
            key={a.label}
            variant="ghost"
            order={i}
            disabled={a.disabled}
            text={a.label}
            onClick={a.run}
          />
        ))}
        {children}
      </frame>
    </frame>
  );
}
export function Toggle(
  props: Choice<boolean> & {
    text: string;
    order?: number;
    disabled?: boolean;
    square?: boolean;
  },
) {
  const [on, set] = useChoice(props, false);
  const t = React.useContext(Context);
  const s = t.toggle;
  const pad = new UDim(0, s.x + s.stroke.Thickness);
  return (
    <textbutton
      {...(on ? t.outlinePressed : s).surface}
      {...s.label}
      LayoutOrder={props.order}
      Text={props.text}
      AutoButtonColor={false}
      Size={UDim2.fromOffset(props.square ? s.height : 0, s.height)}
      AutomaticSize={
        props.square ? Enum.AutomaticSize.None : Enum.AutomaticSize.X
      }
      Interactable={!props.disabled}
      Event={{ Activated: () => set(!on) }}
    >
      <Edges style={s} />
      {!props.square && <uipadding PaddingLeft={pad} PaddingRight={pad} />}
    </textbutton>
  );
}
export function ToggleGroup({
  items,
  initial = [],
  square = false,
  onChange,
}: Options & {
  square?: boolean;
  initial?: string[];
  onChange?: (selected: string[]) => void;
}) {
  const { values, toggle } = useSet(initial, onChange);
  return (
    <Group>
      {items.map((v, i) => (
        <Toggle
          key={v}
          order={i}
          text={v}
          square={square}
          value={values.includes(v)}
          onValueChange={() => toggle(v)}
        />
      ))}
    </Group>
  );
}
export function SegmentedControl(props: Options & Choice<string> & Placement) {
  const [selected, choose] = useChoice(props, props.items[0]);
  const t = React.useContext(Context);
  const s = t.tabsList;
  const count = props.items.size();
  return (
    <frame
      {...s.surface}
      Size={new UDim2(props.width ?? fill, new UDim(0, s.height))}
      LayoutOrder={props.order}
    >
      <Edges style={s} />
      {props.items.map((v, i) => {
        const active = v === selected;
        return (
          <textbutton
            key={v}
            Text={v}
            {...(active ? t.tabsTab : t.inactive).label}
            {...(active ? t.tabIndicator : t.tabsTab).surface}
            Interactable={!props.disabled}
            Position={
              new UDim2(
                i / count,
                s.x - (i * (2 * s.x - s.gap)) / count,
                0,
                s.y,
              )
            }
            Size={
              new UDim2(
                1 / count,
                -s.gap - (2 * s.x - s.gap) / count,
                1,
                -2 * s.y,
              )
            }
            Event={{ Activated: () => choose(v) }}
          >
            <Edges style={t.tabIndicator} />
          </textbutton>
        );
      })}
    </frame>
  );
}
export function Breadcrumb({
  items,
  onNavigate,
}: {
  items: string[];
  onNavigate: (index: number) => void;
}) {
  const t = React.useContext(Context);
  return (
    <Row height={20} gap={12}>
      {items.map((text, i) => {
        const current = i === items.size() - 1;
        return (
          <textbutton
            key={tostring(i)}
            AutomaticSize={Enum.AutomaticSize.X}
            Size={UDim2.fromScale(0, 1)}
            LayoutOrder={i}
            BackgroundTransparency={1}
            {...(current ? t.tabsTab : t.accordionPanel).label}
            Interactable={!current}
            Text={current ? text : text + "    ›  "}
            Event={{ Activated: () => onNavigate(i) }}
          />
        );
      })}
    </Row>
  );
}
export function Pagination(props: Choice<number> & { pages: number }) {
  const [page, choose] = useChoice(props, 1);
  return (
    <Row gap={4}>
      <Button
        key="Back"
        variant="ghost"
        text="‹  Previous"
        disabled={page <= 1}
        onClick={() => choose(page - 1)}
      />
      {new Array<number>(math.min(props.pages, 3), 0).map((_, i) => {
        const n = math.max(1, math.min(props.pages - 2, page - 1)) + i;
        return (
          <Button
            key={tostring(n)}
            variant={page === n ? "outline" : "ghost"}
            order={i + 1}
            width={new UDim(0, 32)}
            text={tostring(n)}
            onClick={() => choose(n)}
          />
        );
      })}
      {props.pages > 3 && <Copy order={4} width={new UDim(0, 20)} text="…" />}
      <Button
        key="Forward"
        order={5}
        variant="ghost"
        text="Next  ›"
        disabled={page >= props.pages}
        onClick={() => choose(page + 1)}
      />
    </Row>
  );
}
export function Collapsible(
  props: Children & Choice<boolean> & { title: string },
) {
  const { title, children } = props;
  const [open, set] = useChoice(props, false);
  const t = React.useContext(Context);
  return (
    <Stack>
      <textbutton
        key="Trigger"
        BackgroundTransparency={1}
        Text={title}
        TextXAlignment={Enum.TextXAlignment.Left}
        {...t.label.label}
        Size={UDim2.fromOffset(0, 24)}
        AutomaticSize={Enum.AutomaticSize.X}
        Event={{ Activated: () => set(!open) }}
      >
        <uipadding PaddingRight={new UDim(0, 24)} />
        <textlabel
          BackgroundTransparency={1}
          {...t.accordionPanel.label}
          Text="›"
          TextSize={22}
          Rotation={open ? -90 : 90}
          Position={new UDim2(1, 8, 0, 0)}
          Size={UDim2.fromOffset(16, 24)}
        />
      </textbutton>
      {open && (
        <Stack key="Content" order={1}>
          {children}
        </Stack>
      )}
    </Stack>
  );
}
const scrollAreas = {
  vertical: ScrollArea1,
  horizontal: ScrollArea2,
  both: ScrollArea3,
  fade: ScrollArea4,
  gutter: ScrollArea5,
};
export function ScrollArea(
  props:
    | (Children & { height?: number })
    | (Placement & { variant: keyof typeof scrollAreas }),
) {
  if ("variant" in props) {
    const Demo = scrollAreas[props.variant];
    return <Demo order={props.order} />;
  }
  return <CustomScrollArea {...props} />;
}
function CustomScrollArea({
  height = 140,
  children,
  order,
}: Children & { height?: number }) {
  const t = React.useContext(Context);
  return (
    <scrollingframe
      LayoutOrder={order}
      BackgroundTransparency={1}
      BorderSizePixel={0}
      Size={new UDim2(1, 0, 0, height)}
      ScrollingDirection={Enum.ScrollingDirection.Y}
      AutomaticCanvasSize={Enum.AutomaticSize.Y}
      CanvasSize={new UDim2()}
      ScrollBarThickness={4}
      ScrollBarImageTransparency={1}
      Event={{
        MouseEnter: (n) => (n.ScrollBarImageTransparency = 0.45),
        MouseLeave: (n) => (n.ScrollBarImageTransparency = 1),
      }}
      ScrollBarImageColor3={t.accordionPanel.label.TextColor3}
    >
      <Edges style={t.outline} />
      <uipadding
        PaddingTop={new UDim(0, 10)}
        PaddingLeft={new UDim(0, 16)}
        PaddingRight={new UDim(0, 16)}
      />
      <uilistlayout
        Padding={new UDim(0, 4)}
        SortOrder={Enum.SortOrder.LayoutOrder}
      />
      {children}
    </scrollingframe>
  );
}
export function Sidebar(props: Options & Choice<string>) {
  const [value, choose] = useChoice(props, props.items[0]);
  const t = React.useContext(Context),
    pad = new UDim(0, t.sidebarGroup.x);
  const [collapsed, set] = React.useState(false);
  return (
    <frame
      {...t.sidebar.surface}
      AutomaticSize={Enum.AutomaticSize.Y}
      Size={UDim2.fromOffset(collapsed ? 48 : t.sidebar.width, 0)}
    >
      <uipadding
        PaddingLeft={pad}
        PaddingRight={pad}
        PaddingTop={pad}
        PaddingBottom={pad}
      />
      <uilistlayout
        Padding={new UDim(0, t.sidebarMenu.gap)}
        SortOrder={Enum.SortOrder.LayoutOrder}
      />
      {["Collapse", ...props.items].map((v, i) => {
        const s = i > 0 && v === value ? t.sidebarActive : t.sidebarMenuButton;
        return (
          <textbutton
            key={v}
            LayoutOrder={i}
            {...s.surface}
            {...s.label}
            TextXAlignment={
              collapsed ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left
            }
            Text={
              i === 0
                ? collapsed
                  ? "›"
                  : "‹  Collapse"
                : collapsed
                  ? v.sub(1, 1)
                  : v
            }
            Size={new UDim2(1, 0, 0, s.height)}
            Event={{ Activated: () => (i === 0 ? set(!collapsed) : choose(v)) }}
          >
            <Edges style={s} />
            <uipadding PaddingLeft={new UDim(0, collapsed ? 0 : s.x)} />
          </textbutton>
        );
      })}
    </frame>
  );
}
export function Table({
  columns,
  rows,
  caption,
  summary,
  fractions,
  renderCell,
}: {
  columns: string[];
  rows: string[][];
  caption?: string;
  summary?: [string, string];
  fractions?: number[];
  renderCell?: (text: string, index: number) => React.ReactElement | undefined;
}) {
  const [sort, setSort] = React.useState(-1);
  const [asc, setAsc] = React.useState(true);
  const t = React.useContext(Context);
  const data = [...rows];
  if (sort >= 0)
    data.sort((a, b) => (asc ? a[sort] < b[sort] : a[sort] > b[sort]));
  const widths = columns.map(
    (_, i) => new UDim(fractions?.[i] ?? 1 / columns.size(), 0),
  );
  return (
    <Stack gap={0}>
      <Row gap={0} height={40}>
        {columns.map((text, i) => (
          <textbutton
            key={text}
            Text={text + (i === sort ? (asc ? " ↑" : " ↓") : "")}
            LayoutOrder={i}
            Size={new UDim2(widths[i], new UDim(1, 0))}
            {...t.accordionPanel.label}
            TextXAlignment={
              i === columns.size() - 1
                ? Enum.TextXAlignment.Right
                : Enum.TextXAlignment.Left
            }
            BackgroundTransparency={1}
            Event={{
              Activated: () => {
                setAsc(i !== sort || !asc);
                setSort(i);
              },
            }}
          >
            <uipadding
              PaddingLeft={new UDim(0, 10)}
              PaddingRight={new UDim(0, 10)}
            />
          </textbutton>
        ))}
      </Row>
      {data.map((row, i) => (
        <Stack key={tostring(i)} order={i + 1} gap={0}>
          <Separator />
          <Row gap={0} order={1} height={38}>
            {row.map((text, j) => (
              <frame
                key={tostring(j)}
                LayoutOrder={j}
                Size={new UDim2(widths[j], new UDim(1, 0))}
                BackgroundTransparency={1}
              >
                <uipadding
                  PaddingLeft={new UDim(0, 10)}
                  PaddingRight={new UDim(0, 10)}
                />
                {renderCell?.(text, j) ?? (
                  <textlabel
                    {...(j === 0 ? t.label : t.input).label}
                    TextXAlignment={
                      j === columns.size() - 1
                        ? Enum.TextXAlignment.Right
                        : Enum.TextXAlignment.Left
                    }
                    TextTruncate={Enum.TextTruncate.AtEnd}
                    BackgroundTransparency={1}
                    Size={UDim2.fromScale(1, 1)}
                    Text={text}
                  />
                )}
              </frame>
            ))}
          </Row>
        </Stack>
      ))}
      {summary !== undefined && (
        <frame
          {...t.kbd.surface}
          LayoutOrder={data.size() + 1}
          Size={new UDim2(1, 0, 0, 42)}
        >
          <uipadding
            PaddingLeft={new UDim(0, 10)}
            PaddingRight={new UDim(0, 10)}
          />
          {summary.map((v, i) => (
            <textlabel
              key={tostring(i)}
              {...t.label.label}
              Text={v}
              TextXAlignment={
                i === 0 ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Right
              }
              BackgroundTransparency={1}
              Size={UDim2.fromScale(1, 1)}
            />
          ))}
        </frame>
      )}
      {caption !== undefined && (
        <textlabel
          LayoutOrder={data.size() + 2}
          {...t.accordionPanel.label}
          Text={caption}
          TextYAlignment={Enum.TextYAlignment.Bottom}
          BackgroundTransparency={1}
          Size={new UDim2(1, 0, 0, 36)}
        />
      )}
    </Stack>
  );
}
