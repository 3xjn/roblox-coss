import React from "@rbxts/react";
import { PageActive, full } from "./shared";
import { Props, Results, Row, Tool } from "./Completion";
import { Rule, Hot, colors, label, Decor, Region, Submit } from "./Selection";

interface Piece {
  s: Rule;
  parts: Tool[];
  remove: Tool;
}
interface MultiProps extends Props {
  pieces: Piece[];
  filledAddon?: Tool;
  team?: Rule;
}

const input = game.GetService("UserInputService");
function PieceView({
  piece,
  box,
  position,
  name,
  onRemove,
}: {
  piece: Piece;
  box: Rule;
  position: UDim2;
  name: string;
  onRemove: () => void;
}) {
  const remove = piece.remove;
  const [over, hover] = React.useBinding(false);
  return (
    <frame key={name} {...colors(box)} Position={position} Size={box.size}>
      <Decor s={box} />
      <React.Fragment key="Parts">
        {piece.parts.map(({ s, icon }, i) =>
          i === 1 && piece.parts.size() > 1 ? (
            <textlabel
              key="Name"
              {...colors(s)}
              {...label(s)}
              TextXAlignment={Enum.TextXAlignment.Left}
              Position={s.pos}
              Size={s.size}
            />
          ) : (
            <Region key={tostring(i)} name={"Part" + i} s={s}>
              {icon()}
            </Region>
          ),
        )}
      </React.Fragment>
      <textbutton
        key="Remove"
        {...colors(remove.s, over)}
        AutoButtonColor={false}
        Text=""
        Size={remove.s.size}
        Position={remove.s.pos}
        Event={{
          Activated: onRemove,
          MouseEnter: () => hover(true),
          MouseLeave: () => hover(false),
        }}
      >
        <Decor s={remove.s} />
        <Hot.Provider value={over}>{remove.icon()}</Hot.Provider>
      </textbutton>
    </frame>
  );
}

export function MultiChoice(props: MultiProps) {
  const { spec, normal, team, pieces } = props;
  const chips = spec.multiple === "chips";
  const active = React.useContext(PageActive);
  const anchor = React.useRef<Frame>();
  const editor = React.useRef<TextBox>();
  // -1 denotes the editor. Keep text input captured while traversing chips.
  const chip = React.useRef(-1);
  const [values, update] = React.useState(spec.defaults!);
  const [query, search] = React.useState("");
  const [open, show] = React.useState(false);
  const [focused, focus] = React.useState(false);
  const [invalid, validate] = React.useState(false);
  const rows = props.groups[0].rows;
  const indexes = values.map((v) => rows.findIndex((r) => r.value === v));
  const selected = values.size() > 0;
  const field = selected && props.filled ? props.filled : props.field;
  const e = field.editor!;
  const addon = selected && props.filledAddon ? props.filledAddon : props.addon;
  const control = invalid ? props.invalid! : focused ? props.focus! : normal;
  const submit = invalid ? props.invalidSubmit : props.submit;
  const width = normal.size.X.Offset;
  const padding = spec.padding ?? 0;
  const gap = spec.gapX ?? 0;
  const step = field.size.Y.Offset + spec.gapY!;
  let x = chips
    ? padding + (addon ? addon.s.size.X.Offset + gap : 0)
    : field.pos.X.Offset;
  let y = chips ? padding : field.pos.Y.Offset;
  // Keep the browser's fractional flex widths until final pixel placement.
  function place(size: number) {
    if (x + size > width - padding) {
      x = padding;
      y += step;
    }
    const point = UDim2.fromOffset(math.round(x), y);
    x += size + gap;
    return point;
  }
  let listHeight = team?.border ?? 0;
  function remove(value: string) {
    update(values.filter((v) => v !== value));
    validate(false);
  }
  const children = indexes.map((index, j) => {
    const piece = pieces[index];
    const box = chips
      ? piece.s
      : pieces[j === indexes.size() - 1 ? pieces.size() - 1 : 0].s;
    const point = chips
      ? place(normal.optionWidths![index])
      : UDim2.fromOffset(team!.border, listHeight);
    if (team)
      listHeight +=
        box.size.Y.Offset +
        (j === indexes.size() - 1 ? team.border : spec.gapY!);
    const name = values[j];
    return (
      <PieceView
        key={name}
        name={name}
        piece={piece}
        box={box}
        position={point}
        onRemove={() => remove(name)}
      />
    );
  });
  const position = chips ? place(spec.minEditor!) : field.pos;
  const size = chips
    ? UDim2.fromOffset(width - padding - position.X.Offset, field.size.Y.Offset)
    : field.size;
  const height = chips
    ? position.Y.Offset + field.size.Y.Offset + padding
    : normal.size.Y.Offset;
  const growth = height - normal.size.Y.Offset;
  const bottom = submit
    ? submit.pos.Y.Offset + growth + submit.size.Y.Offset
    : team && selected
      ? team.pos.Y.Offset + listHeight
      : props.description
        ? props.description.pos.Y.Offset +
          props.description.size.Y.Offset +
          growth
        : normal.pos.Y.Offset + height;
  function close() {
    show(false);
    search("");
  }
  function pick(row: Row) {
    const value = row.value!;
    if (values.includes(value)) remove(value);
    else update([...values, value]);
    validate(false);
    const stay = query === "" ? spec.keepOpen : spec.filteredOpen;
    search("");
    show(stay === true);
    if (stay) editor.current?.CaptureFocus();
  }
  React.useEffect(() => {
    if (!active) {
      close();
      editor.current?.ReleaseFocus();
    }
  }, [active]);
  React.useEffect(() => {
    if (!active || !focused) {
      chip.current = -1;
      return;
    }
    const c = input.InputBegan.Connect((k) => {
      if (chips && selected && query === "") {
        const index = chip.current;
        if (
          k.KeyCode === Enum.KeyCode.Left ||
          (index >= 0 && k.KeyCode === Enum.KeyCode.Right)
        ) {
          show(false);
          const target =
            index < 0
              ? values.size() - 1
              : index + (k.KeyCode === Enum.KeyCode.Left ? -1 : 1);
          chip.current = target >= values.size() ? -1 : target;
          return;
        }
        if (
          k.KeyCode === Enum.KeyCode.Backspace ||
          (index >= 0 && k.KeyCode === Enum.KeyCode.Delete)
        ) {
          remove(values[index < 0 ? values.size() - 1 : index]);
          chip.current = math.min(index, values.size() - 2);
          return;
        }
        chip.current = -1;
      }
      if (
        !open &&
        (k.KeyCode === Enum.KeyCode.Down || k.KeyCode === Enum.KeyCode.Up)
      )
        show(true);
    });
    return () => c.Disconnect();
  }, [active, focused, open, query, values]);
  const textProps = {
    FontFace: field.font,
    TextSize: field.px,
    TextXAlignment: Enum.TextXAlignment.Left,
    BackgroundTransparency: 1,
    Size: full,
  };
  return (
    <frame
      LayoutOrder={props.order}
      Size={UDim2.fromOffset(width, bottom)}
      BackgroundTransparency={1}
    >
      {props.description && (
        <frame
          BackgroundTransparency={1}
          Size={full}
          Position={UDim2.fromOffset(0, growth)}
        >
          <Region name="Description" s={props.description} />
        </frame>
      )}
      {props.label && (
        <textbutton
          key="Label"
          {...colors(props.label)}
          {...label(props.label)}
          Size={props.label.size}
          Position={props.label.pos}
          AutoButtonColor={false}
          Event={{ Activated: () => editor.current?.CaptureFocus() }}
        />
      )}
      <frame
        key="Control"
        ref={anchor}
        {...colors(control)}
        Position={normal.pos}
        Size={UDim2.fromOffset(width, height)}
      >
        <Decor s={control} />
        {chips && <React.Fragment key="Chips">{children}</React.Fragment>}
        {addon && (
          <Region name="Addon" s={addon.s}>
            {addon.icon()}
          </Region>
        )}
        <frame BackgroundTransparency={1} Size={size} Position={position}>
          <uipadding
            PaddingLeft={new UDim(0, e.left)}
            PaddingRight={new UDim(0, e.right)}
            PaddingTop={new UDim(0, e.top - 1)}
            PaddingBottom={new UDim(0, e.bottom + 1)}
          />
          <textbox
            key="Editor"
            ref={editor}
            {...textProps}
            Text={query}
            TextColor3={field.base.fg}
            TextTransparency={field.base.ft}
            ClearTextOnFocus={false}
            ClipsDescendants
            Event={{
              Focused: () => {
                focus(true);
                if (spec.focusOpen) show(true);
              },
              FocusLost: () => focus(false),
              InputBegan: (_, k) => {
                if (
                  k.UserInputType === Enum.UserInputType.MouseButton1 ||
                  k.UserInputType === Enum.UserInputType.Touch
                )
                  show(true);
              },
            }}
            Change={{
              Text: (n) => {
                if (n.Text !== query) {
                  search(n.Text);
                  show(true);
                }
              },
            }}
          />
          <textlabel
            key="Placeholder"
            {...textProps}
            Visible={query === ""}
            Text={e.placeholder}
            TextColor3={e.hint}
            TextTransparency={e.fade}
          />
        </frame>
        {props.toggle && (
          <textbutton
            key="Trigger"
            {...colors(props.toggle.s)}
            Text=""
            AutoButtonColor={false}
            Size={props.toggle.s.size}
            Position={props.toggle.s.pos}
            ZIndex={3}
            Event={{
              Activated: () => {
                if (open) close();
                else {
                  show(true);
                  editor.current?.CaptureFocus();
                }
              },
            }}
          >
            {props.toggle.icon()}
          </textbutton>
        )}
      </frame>
      {team && selected && (
        <frame
          key="Members"
          {...colors(team)}
          Position={team.pos}
          Size={UDim2.fromOffset(team.size.X.Offset, listHeight)}
        >
          <Decor s={team} />
          <React.Fragment key="Rows">{children}</React.Fragment>
        </frame>
      )}
      {invalid && <Region name="Error" s={props.error!} />}
      {submit && (
        <frame
          key="Actions"
          BackgroundTransparency={1}
          Position={UDim2.fromOffset(0, growth)}
          Size={full}
        >
          {selected ? (
            <Submit
              idle={submit}
              busy={props.busy!}
              spinner={props.spinner!}
              delay={spec.delay!}
              period={spec.period!}
              message={() =>
                spec.message!.gsub("{value}", () =>
                  indexes.map((index) => spec.values![index]).join(", "),
                )[0]
              }
            />
          ) : (
            <textbutton
              key="Submit"
              {...colors(submit)}
              {...label(submit)}
              AutoButtonColor={false}
              Size={submit.size}
              Position={submit.pos}
              Event={{ Activated: () => validate(true) }}
            >
              <Decor s={submit} />
            </textbutton>
          )}
        </frame>
      )}
      {active && open && (
        <Results
          config={props}
          anchor={anchor.current!}
          anchorHeight={height}
          query={query}
          selected={values[0] ?? ""}
          checked={values}
          write={() => {}}
          close={close}
          pick={pick}
        />
      )}
    </frame>
  );
}
