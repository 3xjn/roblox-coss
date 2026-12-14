import React from "@rbxts/react";
import { Rule, colors, Decor } from "./Selection";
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
  const [selection, set] = React.useBinding(0);
  const all = 2 ** count - 1;
  function toggle(index: number) {
    const old = selection.getValue();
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
