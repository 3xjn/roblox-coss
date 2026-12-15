import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { PageActive, full } from "./shared";
import {
  firstVisible,
  Rule,
  colors,
  label,
  Decor,
  Region,
  Submit,
} from "./Selection";

export interface Row {
  s: Rule;
  terms?: string[];
  value?: string;
  lines?: Rule[];
  content?: () => React.Element;
}
export interface Tool {
  s: Rule;
  icon: () => React.Element;
}
interface Filter {
  s: Rule;
  decoration: () => React.Element;
  trigger: Tool;
  remove: Tool;
}
interface Spec {
  disabled: boolean;
  combo?: boolean;
  multiple?: "team" | "chips" | "filter";
  defaults?: string[];
  minEditor?: number;
  padding?: number;
  gapX?: number;
  gapY?: number;
  divider?: number;
  keepOpen?: boolean;
  filteredOpen?: boolean;
  zones?: string[][];
  countries?: string[];
  choices?: string[];
  matches?: Record<string, string[]>;
  selectOnFocus?: boolean;
  initial?: string;
  focusOpen?: boolean;
  auto?: boolean;
  inline?: boolean;
  kind?: "movie" | "address";
  gap?: number;
  fade?: number;
  cap?: number;
  inset?: number;
  pad?: number;
  gutter?: number;
  space?: number;
  limit?: number;
  single?: string;
  wait?: number[];
  failureRate?: number;
  period?: number;
  delay?: number;
  message?: string;
  values?: string[];
}
export interface Props {
  filters?: Filter[];
  onPick?: (value: string) => void;
  formatInput?: (text: string) => string;
  normalizeInput?: (text: string) => string;
  displayOrder?: number;
  order?: number;
  spec: Spec;
  normal: Rule;
  caption?: Rule;
  chosen?: Rule;
  header?: Rule;
  search?: Rule;
  opened?: Rule;
  chevron?: Rule;
  field: Rule;
  focus?: Rule;
  filled?: Rule;
  label?: Rule;
  description?: Rule;
  indicator?: Tool;
  toggle?: Tool;
  clear?: Tool;
  addon?: Tool;
  panel?: Rule;
  status?: Rule;
  empty?: Rule;
  emptyText?: Rule;
  failure?: Rule;
  failureText?: Rule;
  renderLoading?: () => React.Element;
  loading?: Rule;
  separator?: Rule;
  groups: { heading?: Rule; rows: Row[] }[];
  submit?: Rule;
  busy?: Rule;
  spinner?: Rule;
  invalid?: Rule;
  invalidSubmit?: Rule;
  error?: Rule;
}
const input = game.GetService("UserInputService");
function trim(value: string) {
  const [result] = value.gsub("^%s*(.-)%s*$", "%1");
  return result;
}
function display(row: Row) {
  return row.value ?? row.s.text;
}
function substitute(text: string, key: string, value: string) {
  const [result] = text.gsub("{" + key + "}", () => value);
  return result;
}
function contains(box: GuiObject | undefined, p: Vector3) {
  if (!box) return false;
  const d = new Vector2(p.X, p.Y).sub(box.AbsolutePosition);
  return (
    d.X >= 0 && d.Y >= 0 && d.X < box.AbsoluteSize.X && d.Y < box.AbsoluteSize.Y
  );
}

export function Completion(props: Props) {
  const { spec, normal, addon } = props;
  const active = React.useContext(PageActive);
  const editor = React.useRef<TextBox>();
  const anchor = React.useRef<Frame>();
  const trigger = React.useRef<TextButton>();
  const detached = props.header !== undefined;
  const [value, setValue] = React.useState(
    detached ? "" : (spec.initial ?? ""),
  );
  const [over, hover] = React.useBinding(false);
  // A combobox commits an option separately from its transient search text.
  const [selected, selectRow] = React.useState(
    spec.matches ? "" : (spec.initial ?? ""),
  );
  const [filter, setFilter] = React.useState("");
  const [checked, check] = React.useState(
    props.filters ? spec.defaults : undefined,
  );
  const triggerFocus = React.useRef(false);
  const committed = spec.combo ? selected : value;
  const clearing = committed !== "" && props.clear !== undefined;
  const [focused, focus] = React.useState(false);
  const [open, show] = React.useState(false);
  const [invalid, validate] = React.useState(false);
  const external = React.useRef<string>();
  const control = invalid ? props.invalid! : focused ? props.focus! : normal;
  const button = invalid ? props.invalidSubmit : props.submit;
  const tool = clearing ? props.clear : props.toggle;
  const field = value !== "" ? (props.filled ?? props.field) : props.field;
  const e = field.editor!;
  const height = button
    ? button.pos.Y.Offset + button.size.Y.Offset
    : props.description
      ? props.description.pos.Y.Offset + props.description.size.Y.Offset
      : normal.pos.Y.Offset + normal.size.Y.Offset;
  function write(target: string) {
    const box = editor.current;
    if (!box || box.Text === target) return;
    external.current = target;
    box.Text = target;
    if (box.IsFocused()) {
      const [length] = utf8.len(target);
      if (typeIs(length, "number")) box.CursorPosition = length + 1;
    }
  }
  function close() {
    show(false);
    if (detached) setValue("");
    else if (spec.combo) {
      write(selected);
      setValue(selected);
    } else if (spec.inline) write(value);
  }
  function pick(row: Row) {
    const target = display(row);
    if (checked) {
      check(
        checked.includes(target)
          ? checked.filter((v) => v !== target)
          : [...checked, target],
      );
      const stay = value === "" ? spec.keepOpen : spec.filteredOpen;
      write("");
      setValue("");
      if (stay) editor.current?.CaptureFocus();
      else close();
      return;
    }
    if (!detached) write(target);
    setValue(detached ? "" : target);
    if (spec.combo) selectRow(target);
    props.onPick?.(target);
    show(false);
    validate(false);
  }
  function edit(text: string) {
    if (text === external.current) {
      external.current = undefined;
      return;
    }
    external.current = undefined;
    if (props.formatInput) {
      text = props.formatInput(text);
      write(text);
    }
    if (spec.matches) setFilter(text);
    setValue(text);
    validate(false);
    if (spec.combo && !detached && text === "" && !props.onPick) selectRow("");
    show(
      spec.matches !== undefined ||
        spec.combo ||
        (text !== "" && (spec.kind !== "address" || trim(text) !== "")),
    );
  }
  React.useEffect(() => {
    if (!active) {
      close();
      editor.current?.ReleaseFocus();
    }
  }, [active]);
  React.useEffect(() => {
    if (!active || !focused || open || spec.kind) return;
    const c = input.InputBegan.Connect((k) => {
      if (k.KeyCode === Enum.KeyCode.Down || k.KeyCode === Enum.KeyCode.Up)
        show(true);
    });
    return () => c.Disconnect();
  }, [focused, open, active]);
  React.useEffect(() => {
    if (active && detached && open) editor.current?.CaptureFocus();
  }, [active, detached, open]);
  const textProps = {
    FontFace: field.font,
    TextSize: field.px,
    TextXAlignment: Enum.TextXAlignment.Left,
    BackgroundTransparency: 1,
    Size: full,
  };
  const inputField = (
    <>
      {addon && (
        <Region name="Addon" s={addon.s}>
          {addon.icon()}
        </Region>
      )}
      <frame
        BackgroundTransparency={1}
        Size={
          detached
            ? new UDim2(1, -2 * field.pos.X.Offset, 0, field.size.Y.Offset)
            : field.size
        }
        Position={field.pos}
      >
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
          Text={detached ? "" : (spec.initial ?? "")}
          TextColor3={field.base.fg}
          TextTransparency={field.base.ft}
          ClearTextOnFocus={false}
          TextEditable={!spec.disabled}
          Interactable={!spec.disabled}
          ClipsDescendants
          Event={{
            Focused: (box) => {
              focus(true);
              if (spec.matches) setFilter("");
              if (spec.selectOnFocus) {
                box.CursorPosition = box.Text.size() + 1;
                box.SelectionStart = 1;
              }
              if (spec.focusOpen && !triggerFocus.current) show(true);
              triggerFocus.current = false;
            },
            FocusLost: (box) => {
              focus(false);
              if (props.normalizeInput) {
                const normalized = props.normalizeInput(box.Text);
                write(normalized);
                setValue(normalized);
              }
            },
            InputBegan: (_, k) => {
              if (
                spec.focusOpen &&
                !spec.disabled &&
                (k.UserInputType === Enum.UserInputType.MouseButton1 ||
                  k.UserInputType === Enum.UserInputType.Touch)
              )
                show(true);
            },
          }}
          Change={{ Text: (n) => edit(n.Text) }}
        />
        <textlabel
          key="Placeholder"
          {...textProps}
          Visible={value === ""}
          Text={e.placeholder}
          TextColor3={e.hint}
          TextTransparency={e.fade}
        />
      </frame>
    </>
  );
  if (props.header) {
    const first = checked?.[0];
    const rows = props.groups[0].rows;
    const variant =
      first !== undefined && checked
        ? rows.findIndex((row) => row.value === first) * rows.size() +
          checked.size()
        : 0;
    const group = props.filters?.[variant];
    const caption = selected === "" ? props.caption! : props.chosen!;
    const face = open ? props.opened! : normal;
    const search = props.search!;
    return (
      <frame
        LayoutOrder={props.order}
        Size={group?.s.size ?? normal.size}
        BackgroundTransparency={1}
      >
        {group && group.decoration()}
        {group && (
          <FilterReset
            button={group.remove}
            reset={() => {
              check([]);
              close();
            }}
          />
        )}
        <textbutton
          key="Trigger"
          ref={trigger}
          {...colors(open ? face : (group?.trigger.s ?? face), over)}
          Text=""
          Size={group?.trigger.s.size ?? full}
          Position={group?.trigger.s.pos}
          AutoButtonColor={false}
          Event={{
            MouseEnter: () => hover(true),
            MouseLeave: () => hover(false),
            Activated: () => (open ? close() : show(true)),
          }}
        >
          <Decor s={group?.trigger.s ?? face} />
          {group ? (
            group.trigger.icon()
          ) : (
            <>
              <textlabel
                key="Value"
                {...colors(caption)}
                {...label(caption)}
                Text={selected || caption.text}
                TextTruncate={Enum.TextTruncate.AtEnd}
                TextXAlignment={Enum.TextXAlignment.Left}
                Position={caption.pos}
                Size={
                  new UDim2(
                    0,
                    props.chevron!.pos.X.Offset - 2 * caption.pos.X.Offset,
                    0,
                    caption.size.Y.Offset,
                  )
                }
              />
              <Region name="Chevron" s={props.chevron!} />
            </>
          )}
        </textbutton>
        {active && open && (
          <Results
            config={props}
            anchor={trigger.current!}
            query={value}
            checked={checked}
            selected={selected}
            close={close}
            pick={pick}
            write={write}
            header={
              <frame
                key="Search"
                {...colors(props.header)}
                Size={
                  new UDim2(
                    1,
                    -2 * props.panel!.border,
                    0,
                    props.header.size.Y.Offset,
                  )
                }
                Position={UDim2.fromOffset(
                  props.panel!.border,
                  props.panel!.border,
                )}
              >
                <Decor s={props.header} />
                <frame
                  key="Control"
                  {...colors(props.focus!)}
                  Position={search.pos}
                  Size={
                    new UDim2(
                      1,
                      -2 * search.pos.X.Offset,
                      0,
                      search.size.Y.Offset,
                    )
                  }
                >
                  <Decor s={props.focus!} />
                  {inputField}
                </frame>
              </frame>
            }
          />
        )}
      </frame>
    );
  }
  function submitMessage() {
    const found = props.groups[0].rows.findIndex(
      (r) => display(r) === committed,
    );
    return substitute(
      spec.message!,
      "value",
      found >= 0 ? spec.values![found] : committed,
    );
  }
  return (
    <frame
      LayoutOrder={props.order}
      Size={UDim2.fromOffset(normal.size.X.Offset, height)}
      BackgroundTransparency={1}
    >
      {props.description && <Region name="Description" s={props.description} />}
      {props.label && (
        <textbutton
          key="Label"
          {...colors(props.label)}
          {...label(props.label)}
          AutoButtonColor={false}
          Size={props.label.size}
          Position={props.label.pos}
          Event={{ Activated: () => editor.current?.CaptureFocus() }}
        />
      )}
      <frame
        key="Control"
        ref={anchor}
        {...colors(control)}
        Position={normal.pos}
        Size={normal.size}
      >
        <Decor s={control} />
        {inputField}
        {tool && (
          <textbutton
            key={clearing ? "Clear" : "Trigger"}
            Interactable={!spec.disabled}
            {...colors(tool.s)}
            Size={tool.s.size}
            Position={tool.s.pos}
            Text=""
            AutoButtonColor={false}
            ZIndex={3}
            Event={{
              Activated: () => {
                if (clearing) {
                  write("");
                  setValue("");
                  selectRow("");
                  show(false);
                } else if (open) close();
                else show(true);
                if (editor.current && !editor.current.IsFocused()) {
                  triggerFocus.current = true;
                  editor.current.CaptureFocus();
                }
              },
            }}
          >
            {tool.icon()}
          </textbutton>
        )}
      </frame>
      {invalid && <Region name="Error" s={props.error!} />}
      {button &&
        (committed === "" ? (
          <textbutton
            key="Submit"
            {...colors(button)}
            {...label(button)}
            AutoButtonColor={false}
            Size={button.size}
            Position={button.pos}
            Event={{ Activated: () => validate(true) }}
          >
            <Decor s={button} />
          </textbutton>
        ) : (
          <Submit
            idle={button}
            busy={props.busy!}
            spinner={props.spinner!}
            delay={spec.delay!}
            period={spec.period!}
            message={submitMessage}
          />
        ))}
      {active &&
        open &&
        props.panel &&
        (!spec.matches || spec.matches[filter] !== undefined) && (
          <Results
            config={props}
            anchor={anchor.current!}
            selected={selected}
            query={
              spec.matches
                ? filter
                : spec.combo && value === selected
                  ? ""
                  : value
            }
            write={write}
            close={close}
            pick={pick}
          />
        )}
    </frame>
  );
}

function FilterReset({ button, reset }: { button: Tool; reset: () => void }) {
  const [over, hover] = React.useBinding(false);
  const s = button.s;
  return (
    <textbutton
      key="RemoveFilter"
      {...colors(s, over)}
      Size={s.size}
      Position={s.pos}
      Text=""
      AutoButtonColor={false}
      Event={{
        MouseEnter: () => hover(true),
        MouseLeave: () => hover(false),
        Activated: reset,
      }}
    >
      <Decor s={s} />
      {button.icon()}
    </textbutton>
  );
}

interface ResultsProps {
  config: Props;
  header?: React.Element;
  anchor: GuiObject;
  query: string;
  selected: string;
  checked?: string[];
  anchorHeight?: number;
  write: (v: string) => void;
  close: () => void;
  pick: (row: Row) => void;
}
export function Results({
  config,
  header,
  anchor,
  query,
  selected,
  checked,
  anchorHeight,
  write,
  close,
  pick,
}: ResultsProps) {
  const { spec } = config,
    panel = config.panel!;
  const surface = React.useRef<Frame>(),
    scroll = React.useRef<ScrollingFrame>();
  const [cursor, highlight] = React.useBinding(-1);
  const [scrollY, scrollTo] = React.useBinding(0);
  const [response, resolve] = React.useState<{
    query: string;
    failed: boolean;
  }>();
  const loading = spec.wait !== undefined && response?.query !== query;
  const failed = !loading && response?.failed;
  React.useEffect(() => {
    if (!spec.wait) return;
    const [debounce, jitter, minimum] = spec.wait;
    const handle = task.delay(
      (debounce + minimum + math.random() * jitter) / 1000,
      () => {
        resolve({
          query,
          failed:
            spec.kind === "movie" &&
            (query === "will_error" || math.random() < spec.failureRate!),
        });
      },
    );
    return () => {
      if (coroutine.status(handle) !== "dead") task.cancel(handle);
    };
  }, [query]);
  const needle = trim(query).lower();
  const [start, move] = React.useState(0);
  const options = React.useMemo(() => {
    const choices =
      spec.zones ??
      (spec.matches?.[query] ?? spec.choices ?? spec.countries)?.map((name) => [
        name,
      ]);
    if (!choices) return undefined;
    const template = config.groups[0].rows[0];
    const filtered: Row[] = [];
    const offsets: number[] = [];
    let bottomY = spec.pad!;
    let wrapIndex = 0;
    let width = 0;
    choices.forEach((pair, i) => {
      const wrap = panel.wrappedRows?.[wrapIndex];
      const wrapped = wrap?.index === i ? wrap : undefined;
      if (wrapped) wrapIndex++;
      if (
        !spec.matches &&
        needle !== "" &&
        !pair.some(
          (part) => part.lower().find(needle, 1, true)[0] !== undefined,
        )
      )
        return;
      width = math.max(width, panel.optionWidths?.[i] ?? 0);
      offsets.push(bottomY);
      bottomY += wrapped?.height ?? template.s.size.Y.Offset;
      if (wrapped) {
        const line = template.lines![0];
        const dy =
          (wrapped.height - template.s.size.Y.Offset) /
          (wrapped.lines.size() - 1);
        filtered.push({
          s: {
            ...template.s,
            size: new UDim2(template.s.size.X, new UDim(0, wrapped.height)),
          },
          lines: wrapped.lines.map((text, j) => ({
            ...line,
            text,
            pos: line.pos.add(UDim2.fromOffset(0, j * dy)),
          })),
          value: pair[0],
        });
      } else
        filtered.push({ s: template.s, lines: template.lines, value: pair[0] });
    });
    return { filtered, width, offsets, bottomY };
  }, [
    needle,
    spec.zones,
    spec.countries,
    spec.choices,
    spec.matches,
    panel,
    spec.pad,
    config.groups[0].rows[0].s,
  ]);
  const virtualRows = options?.filtered;
  const rowHeight = config.groups[0].rows[0].s.size.Y.Offset;
  const entries: Row[] = virtualRows ?? [],
    positions: number[] = options?.offsets ?? [],
    labels: React.Element[] = [];
  let y = spec.pad!,
    total = 0;
  const rowY = (i: number) => positions[i];

  if (virtualRows) {
    total = virtualRows.size();
    y = options!.bottomY;
  } else if (!loading && !failed)
    for (const group of config.groups) {
      const matches = group.rows.filter((r) =>
        (r.terms ?? [r.s.text]).some(
          (t) => t.lower().find(needle, 1, true)[0] !== undefined,
        ),
      );
      total += matches.size();
      if (matches.isEmpty()) continue;
      if (group.heading) {
        const heading = group.heading;
        if (!entries.isEmpty()) {
          const s = config.separator!;
          y += spec.space!;
          labels.push(
            <frame
              key={"Line" + y}
              {...colors(s)}
              Position={UDim2.fromOffset(s.pos.X.Offset, y)}
              Size={new UDim2(1, -2 * s.pos.X.Offset, 0, s.size.Y.Offset)}
            />,
          );
          y += s.size.Y.Offset + spec.space!;
        }
        labels.push(
          <textlabel
            key={heading.text}
            {...colors(heading)}
            {...label(heading)}
            TextXAlignment={Enum.TextXAlignment.Left}
            Position={UDim2.fromOffset(spec.inset!, y)}
            Size={heading.size}
          >
            <Decor s={heading} />
          </textlabel>,
        );
        y += heading.size.Y.Offset;
      }
      for (const row of matches) {
        if (spec.limit !== undefined && entries.size() === spec.limit) break;
        entries.push(row);
        positions.push(y);
        y += row.s.size.Y.Offset;
      }
    }
  const count = entries.size(),
    more = total - count;
  const status = loading
    ? config.loading
    : failed
      ? config.failure
      : count === 0
        ? config.empty
        : spec.kind || more > 0
          ? config.status
          : undefined;
  const info = failed
    ? config.failureText
    : count === 0 && !loading
      ? config.emptyText
      : undefined;
  const statusHeight = status?.size.Y.Offset ?? 0;
  const headerHeight = config.header?.size.Y.Offset ?? 0;
  const content = count > 0 ? y + spec.pad! : 0;
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const origin = anchor.AbsolutePosition.add(inset);
  const below = origin.Y + (anchorHeight ?? anchor.AbsoluteSize.Y) + spec.gap!;
  const above = origin.Y - spec.gap!;
  const screen = camera.ViewportSize;
  const border = panel.border;

  const height = math.min(
    content + statusHeight + headerHeight + 2 * border,
    spec.cap! + 2 * border,
    math.max(above, screen.Y - below) - 8,
  );
  const viewport = math.max(
    0,
    height - 2 * border - statusHeight - headerHeight,
  );
  const gutter = content > viewport ? (spec.gutter ?? 0) : 0;
  // The popup trigger is start-aligned. A negative captured x is the
  // browser's collision correction for the unfiltered list at capture width.
  // Reapply the measured viewport inset after each change in intrinsic width.
  const margin = header ? 5 : 8;
  const width = math.min(
    screen.X - 2 * margin,
    config.filters
      ? panel.size.X.Offset
      : header
        ? math.max(anchor.AbsoluteSize.X, (options?.width ?? 0) + gutter)
        : math.max(
            panel.size.X.Offset,
            (status?.size.X.Offset ?? 0) + 2 * border,
          ),
  );
  const position = UDim2.fromOffset(
    math.clamp(
      math.round(origin.X) +
        (config.filters && origin.X + width > screen.X - margin
          ? anchor.AbsoluteSize.X - width
          : header
            ? 0
            : panel.pos.X.Offset),
      margin,
      math.max(margin, screen.X - width - margin),
    ),
    below + height <= screen.Y - 8 || screen.Y - below >= above
      ? below
      : above - height,
  );
  React.useLayoutEffect(() => {
    const index =
      selected !== "" && query === ""
        ? entries.findIndex((row) => display(row) === selected)
        : spec.auto &&
            count > 0 &&
            (config.filters !== undefined || !spec.combo || query !== "")
          ? 0
          : -1;
    highlight(index);
    if (scroll.current)
      scroll.current.CanvasPosition = new Vector2(
        0,
        index < 0
          ? 0
          : math.max(
              0,
              rowY(index) + entries[index].s.size.Y.Offset - viewport,
            ),
      );
  }, [query, loading, count, selected]);
  React.useEffect(() => {
    const moved = anchor
      .GetPropertyChangedSignal("AbsolutePosition")
      .Connect(close);
    const resized = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(close);
    const c = input.InputBegan.Connect((k) => {
      const code = k.KeyCode;
      if (
        k.UserInputType === Enum.UserInputType.MouseButton1 ||
        k.UserInputType === Enum.UserInputType.Touch
      ) {
        if (
          !contains(surface.current, k.Position) &&
          !contains(anchor, k.Position)
        )
          close();
        return;
      }
      if (
        code === Enum.KeyCode.Escape ||
        code === Enum.KeyCode.Tab ||
        code === Enum.KeyCode.ButtonB
      ) {
        close();
        return;
      }
      const i = cursor.getValue();
      if (code === Enum.KeyCode.Return || code === Enum.KeyCode.KeypadEnter) {
        if (i >= 0 && i < count) pick(entries[i]);
        else close();
      } else if (
        count > 0 &&
        (code === Enum.KeyCode.Down || code === Enum.KeyCode.Up)
      ) {
        const target =
          code === Enum.KeyCode.Down
            ? (i + 1) % count
            : i <= 0
              ? count - 1
              : i - 1;
        highlight(target);
        if (spec.inline) write(display(entries[target]));
        const box = scroll.current!;
        const py = rowY(target),
          endY = py + entries[target].s.size.Y.Offset + spec.pad!;
        box.CanvasPosition = new Vector2(
          0,
          target === 0
            ? 0
            : math.max(endY - viewport, math.min(py, box.CanvasPosition.Y)),
        );
      }
    });
    return () => {
      moved.Disconnect();
      resized.Disconnect();
      c.Disconnect();
    };
  });
  const listY = border + headerHeight + (spec.limit ? 0 : statusHeight);
  function fade(top: boolean) {
    if (!spec.fade || content <= viewport) return undefined;
    const limit = math.min(spec.fade, viewport);
    return (
      <frame
        key={top ? "FadeTop" : "FadeBottom"}
        BackgroundColor3={panel.base.bg}
        BorderSizePixel={0}
        ZIndex={2}
        AnchorPoint={new Vector2(0, top ? 0 : 1)}
        Position={UDim2.fromOffset(border, listY + (top ? 0 : viewport))}
        Size={scrollY.map(
          (y) =>
            new UDim2(
              1,
              -2 * border,
              0,
              math.clamp(top ? y : content - viewport - y, 0, limit),
            ),
        )}
      >
        <uigradient
          Rotation={top ? 90 : -90}
          Transparency={new NumberSequence(0, 1)}
        />
      </frame>
    );
  }
  const first = virtualRows ? math.min(start, math.max(0, count - 1)) : 0;
  const last = virtualRows
    ? math.min(count, first + math.ceil(viewport / rowHeight) + 5)
    : count;
  const visible: number[] = [];
  for (let i = first; i < last; i++) visible.push(i);
  const mark = info ?? status;
  const message = mark
    ? substitute(
        substitute(
          total === 1 && spec.single && !loading ? spec.single : mark.text,
          "count",
          tostring(spec.limit ? more : total),
        ),
        "query",
        query,
      )
    : "";
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={config.displayOrder ?? 100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      <frame
        key="Surface"
        ref={surface}
        Active
        {...colors(panel)}
        Size={UDim2.fromOffset(width, height)}
        Position={position}
      >
        <Decor s={panel} />
        {header}
        {status && mark && (
          <frame
            key="Status"
            BackgroundTransparency={1}
            Position={UDim2.fromOffset(
              border,
              border + headerHeight + (spec.limit ? viewport : 0),
            )}
            Size={new UDim2(1, -2 * border, 0, statusHeight)}
          >
            {loading ? (
              config.renderLoading!()
            ) : (
              <textlabel
                key="Message"
                {...colors(mark)}
                {...label(mark)}
                Text={message}
                TextWrapped
                TextXAlignment={
                  mark.leading !== undefined
                    ? Enum.TextXAlignment.Left
                    : Enum.TextXAlignment.Center
                }
                Position={UDim2.fromOffset(status.textInset ?? 0, 0)}
                Size={new UDim2(1, -2 * (status.textInset ?? 0), 1, 0)}
              />
            )}
          </frame>
        )}
        <scrollingframe
          ref={scroll}
          key="Items"
          BackgroundTransparency={1}
          BorderSizePixel={0}
          Position={UDim2.fromOffset(border, listY)}
          Size={new UDim2(1, -2 * border, 0, viewport)}
          CanvasSize={UDim2.fromOffset(0, content)}
          Change={{
            CanvasPosition: (frame) => {
              scrollTo(frame.CanvasPosition.Y);
              if (virtualRows)
                move(firstVisible(positions, frame.CanvasPosition.Y));
            },
          }}
          ScrollBarThickness={0}
          ScrollingDirection={Enum.ScrollingDirection.Y}
        >
          <React.Fragment key="Groups">{labels}</React.Fragment>
          <React.Fragment key="Rows">
            {visible.map((i) => {
              const r = entries[i];
              return (
                <textbutton
                  key={display(r)}
                  {...colors(
                    r.s,
                    cursor.map((n) => i === n),
                  )}
                  {...label(r.s)}
                  AutoButtonColor={false}
                  TextXAlignment={Enum.TextXAlignment.Left}
                  Position={UDim2.fromOffset(spec.inset!, rowY(i))}
                  Size={
                    new UDim2(
                      1,
                      -2 * spec.inset! - gutter,
                      0,
                      r.s.size.Y.Offset,
                    )
                  }
                  Event={{
                    MouseMoved: () => {
                      if (cursor.getValue() !== i) highlight(i);
                    },
                    Activated: () => pick(r),
                  }}
                >
                  <Decor s={r.s} />
                  {config.indicator &&
                    (checked
                      ? checked.includes(display(r))
                      : selected === display(r)) && (
                      <Region name="Selected" s={config.indicator.s}>
                        {config.indicator.icon()}
                      </Region>
                    )}
                  {r.content?.()}
                  <React.Fragment key="Lines">
                    {r.lines?.map((s, k) => (
                      <textlabel
                        key={tostring(k)}
                        {...colors(s)}
                        {...label(s)}
                        Text={
                          virtualRows && r.lines!.size() === 1
                            ? display(r)
                            : s.text
                        }
                        TextXAlignment={Enum.TextXAlignment.Left}
                        TextTruncate={Enum.TextTruncate.AtEnd}
                        Position={s.pos}
                        Size={
                          header
                            ? new UDim2(
                                1,
                                s.size.X.Offset - r.s.size.X.Offset,
                                0,
                                s.size.Y.Offset,
                              )
                            : spec.combo
                              ? s.size
                              : new UDim2(
                                  1,
                                  -2 * s.pos.X.Offset,
                                  0,
                                  s.size.Y.Offset,
                                )
                        }
                      />
                    ))}
                  </React.Fragment>
                </textbutton>
              );
            })}
          </React.Fragment>
        </scrollingframe>
        {fade(true)}
        {fade(false)}
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
