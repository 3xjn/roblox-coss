import React from "@rbxts/react";
import { Rule, colors, Decor, label } from "./Selection";
import { full } from "./shared";

type Props = { name: string; s: Rule };
interface Model {
  selection: React.Binding<number>;
  all: number;
  toggle: (index: number) => void;
}
const Table = React.createContext<Model>(undefined!);

export function TableViewport({
  name,
  s,
  count,
  children,
}: React.PropsWithChildren<Props & { count: number }>) {
  const minimum = s.tableMin!;
  const flight = React.useContext(Flight);
  const [selected, set] = React.useBinding(0);
  const page = flight?.records;
  const selection = React.useMemo(
    () =>
      page
        ? selected.map((bits) => {
            let visible = 0;
            page.forEach((id, i) => {
              if (bit32.btest(bits, 2 ** id))
                visible = bit32.bor(visible, 2 ** i);
            });
            return visible;
          })
        : selected,
    [page, selected],
  );
  const all = 2 ** count - 1;
  function toggle(index: number) {
    const old = selected.getValue();
    if (page) {
      if (index !== 0) {
        set(bit32.bxor(old, 2 ** page[index - 1]));
        return;
      }
      let mask = 0;
      for (const id of page) mask = bit32.bor(mask, 2 ** id);
      set(
        bit32.band(mask, old) === mask
          ? bit32.band(old, bit32.bnot(mask))
          : bit32.bor(old, mask),
      );
      return;
    }
    set(
      index === 0 ? (old === all ? 0 : all) : bit32.bxor(old, 2 ** (index - 1)),
    );
  }
  return (
    <Table.Provider value={{ selection, all, toggle }}>
      <scrollingframe
        key={name}
        {...colors(s)}
        Size={s.size}
        Position={s.pos}
        CanvasSize={UDim2.fromOffset(minimum, 0)}
        ScrollingDirection={Enum.ScrollingDirection.X}
        ScrollBarThickness={4}
        ScrollBarImageTransparency={1}
        Event={{
          MouseEnter: (n) => (n.ScrollBarImageTransparency = 0.55),
          MouseLeave: (n) => (n.ScrollBarImageTransparency = 1),
        }}
      >
        <frame key="Columns" Size={full} BackgroundTransparency={1}>
          <uisizeconstraint MinSize={new Vector2(minimum, 0)} />
          {children}
        </frame>
      </scrollingframe>
    </Table.Provider>
  );
}

// The table and every checkbox share one selection binding. No tree rebuild
// is needed for selection, and a pointer crossing only updates two rows.
export function TableBand({
  name,
  s,
  index,
  children,
}: React.PropsWithChildren<Props & { index: number }>) {
  const { selection } = React.useContext(Table);
  const [over, hover] = React.useBinding(false);
  const hot = s.rowHover!;
  const color = s.rowSelected
    ? React.joinBindings({ over, selection }).map(
        ({ over: on, selection: bits }) =>
          bit32.btest(bits, 2 ** (index - 1))
            ? s.rowSelected!
            : on
              ? hot.color
              : s.base.bg,
      )
    : over.map((on) => (on ? hot.color : s.base.bg));
  return (
    <frame
      key={index > 0 ? "Row" + index : name}
      Position={s.pos}
      Size={s.size}
      BorderSizePixel={0}
      BackgroundColor3={color}
      BackgroundTransparency={over.map((on) => (on ? hot.fade : s.base.bt))}
      Event={{ MouseEnter: () => hover(true), MouseLeave: () => hover(false) }}
    >
      <Decor s={s} />
      {children}
    </frame>
  );
}

export function TableCheck({
  index,
  s,
  checked,
  mixed,
}: {
  index: number;
  s: Rule;
  checked: React.ReactNode;
  mixed?: React.ReactNode;
}) {
  const { selection, all, toggle } = React.useContext(Table);
  return (
    <textbutton
      key={index === 0 ? "SelectAll" : "Select" + index}
      Size={s.size}
      Position={s.pos}
      {...colors(s)}
      Text=""
      AutoButtonColor={false}
      Event={{ Activated: () => toggle(index) }}
    >
      <Decor s={s} />
      <frame
        key="Checked"
        BackgroundTransparency={1}
        Size={full}
        Visible={selection.map((bits) =>
          index === 0 ? bits === all : bit32.btest(bits, 2 ** (index - 1)),
        )}
      >
        {checked}
      </frame>
      {mixed && (
        <frame
          key="Mixed"
          BackgroundTransparency={1}
          Size={full}
          Visible={selection.map((bits) => bits !== 0 && bits !== all)}
        >
          {mixed}
        </frame>
      )}
    </textbutton>
  );
}

interface FlightState {
  records: number[];
  sortBy: (column: number) => void;
  page: number;
  pages: number;
  update: (page: number) => void;
}
const Flight = React.createContext<FlightState | undefined>(undefined);

export function FlightGrid({
  order,
  s,
  initial,
  orders,
  count,
  render,
}: {
  order?: number;
  s: Rule;
  initial: number;
  orders: number[][];
  count: number;
  render: (
    page: number,
    update: (page: number) => void,
    sort: number,
    records: number[],
  ) => React.ReactNode;
}) {
  const [state, set] = React.useState({ page: 0, sort: initial });
  const { page, sort } = state;
  const pages = orders[sort].size() / count;
  const records = new Array<number>();
  for (let j = 0; j < count; j++) records.push(orders[sort][page * count + j]);
  function update(targetPage: number) {
    if (targetPage >= 0 && targetPage < pages) set({ page: targetPage, sort });
  }
  function sortBy(column: number) {
    set({ page: 0, sort: sort === column * 2 ? column * 2 + 1 : column * 2 });
  }
  return (
    <Flight.Provider value={{ records, page, pages, update, sortBy }}>
      <frame key="Flights" LayoutOrder={order} Size={s.size} {...colors(s)}>
        <Decor s={s} />
        {render(page, update, sort, records)}
      </frame>
    </Flight.Provider>
  );
}

export function SortHeading({
  column,
  s,
  children,
}: React.PropsWithChildren<{ column: number; s: Rule }>) {
  const flight = React.useContext(Flight)!;
  return (
    <textbutton
      key={"Sort" + s.text}
      {...colors(s)}
      {...label(s)}
      Position={s.pos}
      Size={s.size}
      TextXAlignment={Enum.TextXAlignment.Left}
      AutoButtonColor={false}
      Event={{ Activated: () => flight.sortBy(column) }}
    >
      {children}
    </textbutton>
  );
}

export function PageStep({
  s,
  step,
  children,
}: React.PropsWithChildren<Props & { step: number }>) {
  const { page, update, pages } = React.useContext(Flight)!;
  const [over, hover] = React.useBinding(false);
  const targetPage = page + step;
  const enabled = targetPage >= 0 && targetPage < pages;
  return (
    <textbutton
      key={step === 1 ? "Next" : "Previous"}
      {...colors(s, enabled ? over : undefined)}
      Text=""
      Position={s.pos}
      Size={s.size}
      Interactable={enabled}
      AutoButtonColor={false}
      Event={{
        Activated: () => update(targetPage),
        MouseEnter: () => hover(true),
        MouseLeave: () => hover(false),
      }}
    >
      <Decor s={s} />
      {children}
    </textbutton>
  );
}
