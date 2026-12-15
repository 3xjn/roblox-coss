import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  colors,
  firstVisible,
  label,
  Decor,
  Region,
  Rule,
  Submit,
} from "./Selection";
import { full, PageActive } from "./shared";

interface Row {
  s: Rule;
  disabled: boolean;
  label: string;
  body: () => React.Element;
  selected?: () => React.Element;
}
interface Form {
  submit: Rule;
  invalidSubmit: Rule;
  invalid: Rule;
  busy: Rule;
  spinner: Rule;
  error: React.Element;
  messages: string[];
  delay: number;
  period: number;
}
interface Arrow {
  box: Rule;
  icon: () => React.Element;
}
interface Props {
  opener?: { open?: () => void };
  up?: Arrow;
  down?: Arrow;
  order?: number;
  trigger: Rule;
  openTrigger?: Rule;
  listbox?: boolean;
  fieldLabel?: Rule;
  caption: () => React.Element;
  initial: number[];
  value?: number;
  onValueChange?: (index: number) => void;
  disabled: boolean;
  decor: React.Element;
  description?: Rule;
  panel?: Rule;
  align?: boolean;
  rows?: Row[];
  details?: React.Element;
  mark?: React.Element;
  dynamic?: Rule;
  summaries?: string[];
  options?: string[];
  optionText?: Rule;
  form?: Form;
}
const input = game.GetService("UserInputService");
function Value({ s, text }: { s: Rule; text: string }) {
  return (
    <textlabel
      key="Value"
      {...colors(s)}
      {...label(s)}
      Text={text}
      TextXAlignment={Enum.TextXAlignment.Left}
      TextTruncate={Enum.TextTruncate.AtEnd}
      Position={s.pos}
      Size={s.size}
    />
  );
}
export function NativeSelect(props: Props) {
  const { order, trigger, disabled, initial, rows, summaries, form, options } =
    props;
  const [localSelection, update] = React.useState(initial);
  const selected = props.value !== undefined ? [props.value] : localSelection;
  const [invalid, validate] = React.useState(false);
  const buttonRef = React.useRef<TextButton>();
  const [anchor, show] = React.useState<TextButton>();
  const opener = props.opener;
  React.useEffect(() => {
    if (!opener || disabled) return;
    opener.open = () => show(buttonRef.current);
    return () => {
      opener.open = undefined;
    };
  }, [opener, disabled]);
  const active = React.useContext(PageActive);
  React.useEffect(() => {
    if (!active) show(undefined);
  }, [active]);
  const first = selected[0] ?? -1;
  const s = invalid
    ? form!.invalid
    : anchor && props.openTrigger
      ? props.openTrigger
      : trigger;
  const button = invalid ? form!.invalidSubmit : form?.submit;
  const bottom = button ?? props.description ?? s;
  const dynamic = summaries
    ? selected.isEmpty()
      ? summaries[0]
      : summaries[first * rows!.size() + selected.size()]
    : options?.[first];
  function pick(i: number) {
    if (summaries) {
      update((old) =>
        old.includes(i) ? old.filter((n) => n !== i) : [...old, i],
      );
    } else {
      if (props.onValueChange) props.onValueChange(i);
      else update([i]);
      validate(false);
      show(undefined);
    }
  }
  const render = rows?.[first]?.selected ?? props.caption;
  return (
    <frame
      key="SelectRoot"
      LayoutOrder={order}
      BackgroundTransparency={1}
      Size={
        new UDim2(
          s.size.X.Scale,
          s.size.X.Offset,
          0,
          bottom.pos.Y.Offset + bottom.size.Y.Offset,
        )
      }
    >
      {props.decor}
      {props.fieldLabel && (
        <Region name="field-label" s={props.fieldLabel}>
          <textbutton
            key="OpenSelect"
            Text=""
            BackgroundTransparency={1}
            Size={full}
            Interactable={!disabled}
            Event={{ Activated: () => show(buttonRef.current) }}
          />
        </Region>
      )}
      <textbutton
        key="Trigger"
        ref={buttonRef}
        {...colors(s)}
        Position={s.pos}
        Size={s.size}
        AutoButtonColor={false}
        Interactable={!disabled}
        Text=""
        Event={{ Activated: (n) => show(n) }}
      >
        <Decor s={s} />
        <React.Fragment key={tostring(first)}>{render()}</React.Fragment>
        {dynamic !== undefined && <Value s={props.dynamic!} text={dynamic} />}
      </textbutton>
      {invalid && form?.error}
      {form &&
        button &&
        (selected.isEmpty() ? (
          <textbutton
            key="Submit"
            {...colors(button)}
            {...label(button)}
            Position={button.pos}
            Size={button.size}
            AutoButtonColor={false}
            Event={{ Activated: () => validate(true) }}
          >
            <Decor s={button} />
          </textbutton>
        ) : (
          <Submit
            idle={button}
            busy={form.busy}
            spinner={form.spinner}
            delay={form.delay}
            period={form.period}
            message={form.messages[first]}
          />
        ))}
      {anchor && active && (
        <Options
          config={props}
          selected={selected}
          anchor={anchor}
          pick={pick}
          close={() => show(undefined)}
        />
      )}
    </frame>
  );
}

interface Open {
  config: Props;
  selected: number[];
  anchor: TextButton;
  pick: (i: number) => void;
  close: () => void;
}
function Options({ config, selected, anchor, pick, close }: Open) {
  const rows = config.rows!,
    panel = config.panel!,
    options = config.options;
  const count = options?.size() ?? rows.size();
  const height = rows[0].s.size.Y.Offset;
  const row = (i: number) => (options ? rows[0] : rows[i]);
  const wraps = panel.wrappedRows;
  const rowHeight = (i: number) =>
    wraps?.find((w) => w.index === i)?.height ?? row(i).s.size.Y.Offset;
  const originY = rows[0].s.pos.Y.Offset;
  const offsets = React.useMemo(() => {
    const result: number[] = [];
    if (!options) return result;
    let y = originY;
    for (let i = 0; i < count; i++) {
      result.push(y);
      y += rowHeight(i);
    }
    return result;
  }, [options, count, height, originY, wraps]);
  const top = (i: number) => (options ? offsets[i] : row(i).s.pos.Y.Offset);
  const [start] = React.useState(selected[0] ?? 0);
  const [cursor, highlight] = React.useBinding(start);
  const list = React.useRef<ScrollingFrame>();
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [screen, resize] = React.useState(camera.ViewportSize);
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const origin = anchor.AbsolutePosition.add(inset);
  const pad = panel.border;
  const width = math.min(
    screen.X - 20,
    panel.size.X.Scale * anchor.AbsoluteSize.X + panel.size.X.Offset,
  );
  const x = math.clamp(
    origin.X + panel.pos.X.Offset,
    10,
    math.max(10, screen.X - width - 10),
  );
  const below = origin.Y + anchor.AbsoluteSize.Y + panel.pos.Y.Offset;
  const available = config.listbox
    ? math.max(origin.Y - 10, screen.Y - 10 - below)
    : screen.Y - 20;
  const size = math.min(panel.size.Y.Offset, available);
  const desired = config.align
    ? origin.Y + panel.pos.Y.Offset - top(start)
    : below + size <= screen.Y - 10
      ? below
      : origin.Y - size - panel.pos.Y.Offset;
  const y = math.clamp(desired, 10, math.max(10, screen.Y - size - 10));
  const viewport = size - 2 * pad;
  const total = panel.size.Y.Offset - 2 * pad;
  const offset = math.clamp(
    config.align
      ? y - desired
      : config.listbox
        ? top(start) + rowHeight(start) - viewport
        : 0,
    0,
    math.max(0, total - viewport),
  );
  const [scrollY, scrollTo] = React.useBinding(offset);
  const timer = React.useRef<thread>();
  const halt = () => {
    if (timer.current) task.cancel(timer.current);
    timer.current = undefined;
  };
  React.useEffect(() => halt, [total, viewport]);
  function arrow(up: boolean, style: Arrow) {
    if (total <= viewport) return undefined;
    const h = style.box.size.Y.Offset;
    // Base UI's scroll arrow advances to the next hidden row every 40ms.
    function advance() {
      timer.current = undefined;
      const frame = list.current;
      if (!frame) return;
      const current = frame.CanvasPosition.Y;
      let target = up ? 0 : total - viewport;
      if (up) {
        for (let k = count - 1; k >= 0; k--) {
          if (top(k) < current + h - 1) {
            target = math.max(0, top(k) - h);
            break;
          }
        }
      } else {
        for (let k = 0; k < count; k++) {
          const bottom = top(k) + rowHeight(k);
          if (bottom > current + viewport - h + 1) {
            target = math.min(total - viewport, bottom - viewport + h);
            break;
          }
        }
      }
      if (math.abs(current - target) < 1) return;
      frame.CanvasPosition = new Vector2(0, target);
      timer.current = task.delay(0.04, advance);
    }
    return (
      <textbutton
        key={up ? "ScrollUp" : "ScrollDown"}
        Text=""
        BackgroundTransparency={1}
        AutoButtonColor={false}
        ZIndex={3}
        AnchorPoint={new Vector2(0, up ? 0 : 1)}
        Position={UDim2.fromScale(0, up ? 0 : 1)}
        Size={new UDim2(1, 0, 0, h)}
        Visible={scrollY.map((v) => (up ? v > 0 : v < total - viewport - 1))}
        Event={{
          MouseMoved: () => {
            if (!timer.current) timer.current = task.delay(0.04, advance);
          },
          MouseLeave: halt,
        }}
      >
        <frame
          key="Fade"
          ZIndex={0}
          BorderSizePixel={0}
          BackgroundColor3={panel.base.bg}
          Position={new UDim2(0, pad, up ? 0 : -1, up ? pad : -pad)}
          Size={new UDim2(1, -2 * pad, 2, 0)}
        >
          <uicorner CornerRadius={new UDim(0, panel.radius - pad)} />
          <uigradient
            Rotation={up ? 90 : -90}
            Transparency={
              new NumberSequence([
                new NumberSequenceKeypoint(0, 0),
                new NumberSequenceKeypoint(0.5, 0),
                new NumberSequenceKeypoint(1, 1),
              ])
            }
          />
        </frame>
        {style.icon()}
      </textbutton>
    );
  }
  const [windowStart, move] = React.useState(firstVisible(offsets, offset));
  const first = options ? windowStart : 0;
  const last = options
    ? math.min(count, first + math.ceil(viewport / height) + 5)
    : count;
  React.useLayoutEffect(() => {
    list.current!.CanvasPosition = new Vector2(0, offset);
    const c = camera
      .GetPropertyChangedSignal("ViewportSize")
      .Connect(() => resize(camera.ViewportSize));
    const moved = anchor
      .GetPropertyChangedSignal("AbsolutePosition")
      .Connect(close);
    return () => {
      c.Disconnect();
      moved.Disconnect();
    };
  }, [offset, anchor]);
  const prefix = React.useRef("");
  const lastKey = React.useRef(0);
  React.useEffect(() => {
    function focus(i: number) {
      highlight(i);
      const box = list.current!;
      const py = top(i);
      const edge = top(0);
      const low =
        i === count - 1
          ? total - viewport
          : py + rowHeight(i) + edge - viewport;
      box.CanvasPosition = new Vector2(
        0,
        i === 0 ? 0 : math.max(low, math.min(box.CanvasPosition.Y, py)),
      );
    }
    const c = input.InputBegan.Connect((key) => {
      const code = key.KeyCode;
      if (
        code === Enum.KeyCode.Escape ||
        code === Enum.KeyCode.Tab ||
        code === Enum.KeyCode.ButtonB
      ) {
        close();
        return;
      }
      const current = cursor.getValue();
      if (
        code === Enum.KeyCode.Return ||
        code === Enum.KeyCode.Space ||
        code === Enum.KeyCode.ButtonA
      ) {
        pick(current);
        return;
      }
      const down = code === Enum.KeyCode.Down || code === Enum.KeyCode.DPadDown;
      const up = code === Enum.KeyCode.Up || code === Enum.KeyCode.DPadUp;
      if (
        up ||
        down ||
        code === Enum.KeyCode.Home ||
        code === Enum.KeyCode.End
      ) {
        const d = up || code === Enum.KeyCode.End ? -1 : 1;
        const base = up || down ? current : d === 1 ? -1 : count;
        for (let step = 1; step <= count; step++) {
          const i = (base + step * d + count) % count;
          if (!row(i).disabled) {
            focus(i);
            break;
          }
        }
      } else if (code.Name.size() === 1) {
        const now = os.clock();
        prefix.current =
          (now - lastKey.current < 0.5 ? prefix.current : "") +
          code.Name.lower();
        lastKey.current = now;
        for (let k = 1; k <= count; k++) {
          const i = (current + k) % count;
          if (
            !row(i).disabled &&
            (options?.[i] ?? row(i).label)
              .lower()
              .sub(1, prefix.current.size()) === prefix.current
          ) {
            focus(i);
            break;
          }
        }
      }
    });
    return () => c.Disconnect();
  });
  const items = new Array<React.Element>();
  for (let i = first; i < last; i++) {
    const index = i,
      wrapped = wraps?.find((w) => w.index === i),
      option = row(i),
      s = option.s;
    items.push(
      <textbutton
        key={"Option" + tostring(i + 1)}
        Text=""
        {...colors(
          s,
          cursor.map((v) => v === index),
        )}
        AutoButtonColor={false}
        Interactable={!option.disabled}
        Position={UDim2.fromOffset(s.pos.X.Offset, top(i))}
        Size={
          wrapped ? new UDim2(s.size.X, new UDim(0, wrapped.height)) : s.size
        }
        Event={{
          MouseMoved: () => {
            if (!option.disabled && cursor.getValue() !== index)
              highlight(index);
          },
          Activated: () => {
            if (!option.disabled) pick(index);
          },
        }}
      >
        <Decor s={s} />
        {selected.includes(index) && config.mark}
        {wrapped ? (
          wrapped.lines.map((text, j) => {
            const line = config.optionText!;
            const dy = (wrapped.height - height) / (wrapped.lines.size() - 1);
            return (
              <Value
                key={j}
                s={{ ...line, pos: line.pos.add(UDim2.fromOffset(0, j * dy)) }}
                text={text}
              />
            );
          })
        ) : options && config.listbox ? (
          <textlabel
            key="Value"
            {...label(
              s,
              cursor.map((v) => v === index),
            )}
            BackgroundTransparency={1}
            Text={options[index]}
            TextXAlignment={Enum.TextXAlignment.Left}
            Size={full}
          />
        ) : options ? (
          <Value s={config.optionText!} text={options[index]} />
        ) : (
          option.body()
        )}
      </textbutton>,
    );
  }
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      <textbutton
        key="Outside"
        Text=""
        BackgroundTransparency={1}
        Size={full}
        AutoButtonColor={false}
        Event={{ Activated: close }}
      />
      <frame
        key="Surface"
        {...colors(panel)}
        Position={UDim2.fromOffset(x, y)}
        Size={UDim2.fromOffset(width, size)}
        ZIndex={2}
        Active
      >
        <Decor s={panel} />
        <scrollingframe
          key="Items"
          ref={list}
          BackgroundTransparency={1}
          BorderSizePixel={0}
          Position={UDim2.fromOffset(pad, pad)}
          Size={new UDim2(1, -2 * pad, 1, -2 * pad)}
          ScrollBarThickness={0}
          ScrollingDirection={Enum.ScrollingDirection.Y}
          CanvasSize={UDim2.fromOffset(0, total)}
          Change={{
            CanvasPosition: (n) => {
              scrollTo(n.CanvasPosition.Y);
              if (options) move(firstVisible(offsets, n.CanvasPosition.Y));
            },
          }}
        >
          {config.details}
          <React.Fragment>{items}</React.Fragment>
        </scrollingframe>
        {config.up && arrow(true, config.up)}
        {config.down && arrow(false, config.down)}
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
