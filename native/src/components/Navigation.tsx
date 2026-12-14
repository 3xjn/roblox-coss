import React from "@rbxts/react";
import { Choice, Context, Edges, Placement, fill, useChoice } from "./shared";
import { Action, Children, Copy, Options, Row, Stack, useSet } from "./Parts";
import { Button, Separator } from "./Controls";

export function Group({ children, order }: Children) {
  return (
    <Row gap={0} order={order}>
      {children}
    </Row>
  );
}
export function Toolbar({ actions }: { actions: Action[] }) {
  return (
    <Row gap={4}>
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
    </Row>
  );
}
export function Toggle(
  props: Choice<boolean> & { text: string; order?: number; disabled?: boolean },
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
      Size={UDim2.fromOffset(0, s.height)}
      AutomaticSize={Enum.AutomaticSize.X}
      Interactable={!props.disabled}
      Event={{ Activated: () => set(!on) }}
    >
      <Edges style={s} />
      <uipadding PaddingLeft={pad} PaddingRight={pad} />
    </textbutton>
  );
}
export function ToggleGroup({
  items,
  initial = [],
  onChange,
}: Options & { initial?: string[]; onChange?: (selected: string[]) => void }) {
  const { values, toggle } = useSet(initial, onChange);
  return (
    <Group>
      {items.map((v, i) => (
        <Toggle
          key={v}
          order={i}
          text={v}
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
    <Row height={24} gap={6}>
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
            Text={current ? text : text + "   /"}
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
    <Row>
      <Button
        key="Back"
        variant="outline"
        text="‹"
        disabled={page <= 1}
        onClick={() => choose(page - 1)}
      />
      <Copy
        order={1}
        width={new UDim(0, 86)}
        text={`Page ${page} of ${props.pages}`}
      />
      <Button
        key="Forward"
        order={2}
        variant="outline"
        text="›"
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
  return (
    <Stack>
      <Button
        key="Trigger"
        variant="outline"
        text={(open ? "−  " : "+  ") + title}
        onClick={() => set(!open)}
      />
      {open && (
        <Stack key="Content" order={1}>
          {children}
        </Stack>
      )}
    </Stack>
  );
}
export function ScrollArea({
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
      ScrollBarImageColor3={t.accordionPanel.label.TextColor3}
    >
      <uilistlayout
        Padding={new UDim(0, 6)}
        SortOrder={Enum.SortOrder.LayoutOrder}
      />
      {children}
    </scrollingframe>
  );
}
export function Sidebar(props: Options & Choice<string>) {
  const [value, choose] = useChoice(props, props.items[0]);
  const [collapsed, set] = React.useState(false);
  return (
    <Stack surface pad={8} gap={4} width={new UDim(0, collapsed ? 56 : 210)}>
      <Button
        key="Collapse"
        variant="ghost"
        text={collapsed ? "›" : "‹  Collapse"}
        onClick={() => set(!collapsed)}
      />
      {props.items.map((v, i) => (
        <Button
          key={v}
          order={i + 1}
          text={collapsed ? v.sub(1, 1) : v}
          width={fill}
          variant={v === value ? "outline" : "ghost"}
          onClick={() => choose(v)}
        />
      ))}
    </Stack>
  );
}
export function Table({
  columns,
  rows,
}: {
  columns: string[];
  rows: string[][];
}) {
  const [sort, setSort] = React.useState(-1);
  const [asc, setAsc] = React.useState(true);
  const t = React.useContext(Context);
  const data = [...rows];
  if (sort >= 0)
    data.sort((a, b) => (asc ? a[sort] < b[sort] : a[sort] > b[sort]));
  const width = new UDim(1 / columns.size(), 0);
  return (
    <Stack gap={0}>
      <Row gap={0}>
        {columns.map((text, i) => (
          <textbutton
            key={text}
            Text={text + (i === sort ? (asc ? " ↑" : " ↓") : "")}
            LayoutOrder={i}
            Size={new UDim2(width, new UDim(1, 0))}
            {...t.accordionPanel.label}
            TextXAlignment={Enum.TextXAlignment.Left}
            BackgroundTransparency={1}
            Event={{
              Activated: () => {
                setAsc(i !== sort || !asc);
                setSort(i);
              },
            }}
          />
        ))}
      </Row>
      {data.map((row, i) => (
        <Stack key={tostring(i)} order={i + 1} gap={0}>
          <Separator />
          <Row gap={0} order={1}>
            {row.map((text, j) => (
              <Copy key={tostring(j)} width={width} order={j} text={text} />
            ))}
          </Row>
        </Stack>
      ))}
    </Stack>
  );
}
