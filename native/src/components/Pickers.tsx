import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  Context,
  Edges,
  Choice,
  useChoice,
  center,
  full,
  useMotion,
} from "./shared";
import { Action, Stack, Options, Row } from "./Parts";
import { Button, Input } from "./Controls";

type PickerProps = Options & Choice<string> & { placeholder?: string };
type Mode = "select" | "combo" | "auto" | "command";

function ChevronPair() {
  const t = React.useContext(Context);
  return (
    <frame
      BackgroundTransparency={1}
      AnchorPoint={center}
      Position={new UDim2(1, -16, 0.5, 0)}
      Size={UDim2.fromOffset(16, 16)}
    >
      {[-1, 1].map((y) => (
        <frame key={tostring(y)} BackgroundTransparency={1} Size={full}>
          {[-1, 1].map((x) => (
            <frame
              key={tostring(x)}
              BorderSizePixel={0}
              BackgroundColor3={t.selectIcon.label.TextColor3}
              BackgroundTransparency={0.2}
              AnchorPoint={center}
              Position={new UDim2(0.5, x * 1.7, 0.5, y * 3.4)}
              Rotation={-45 * x * y}
              Size={UDim2.fromOffset(5, 1.5)}
            />
          ))}
        </frame>
      ))}
    </frame>
  );
}

function Magnifier() {
  const t = React.useContext(Context);
  return (
    <frame
      Position={new UDim2(0, 21, 0.5, -7)}
      Size={UDim2.fromOffset(11, 11)}
      BackgroundTransparency={1}
    >
      <uicorner CornerRadius={new UDim(0.5, 0)} />
      <uistroke
        Color={t.commandField.label.TextColor3}
        Thickness={1.4}
        Transparency={0.2}
      />
      <frame
        Position={UDim2.fromOffset(9, 11)}
        Size={UDim2.fromOffset(6, 1.5)}
        Rotation={45}
        BorderSizePixel={0}
        BackgroundTransparency={0.2}
        BackgroundColor3={t.commandField.label.TextColor3}
      />
    </frame>
  );
}

function Picker(props: PickerProps & { mode: Mode; label?: string }) {
  const t = React.useContext(Context);
  const [value, choose] = useChoice(props, "");
  const [query, search] = React.useState("");
  const [anchor, setAnchor] = React.useState<GuiObject>();
  const [index, highlight] = React.useState(0);
  const command = props.mode === "command",
    combo = props.mode === "combo",
    auto = props.mode === "auto";
  const editable = combo || auto;
  const filter = auto ? value : query;
  const options = props.items.filter(
    (v) => v.lower().find(filter.lower(), 1, true)[0] !== undefined,
  );
  function open(n: GuiObject) {
    if (anchor || props.disabled) return;
    highlight(
      editable || command ? 0 : math.max(0, props.items.indexOf(value)),
    );
    setAnchor(n);
  }
  function dismiss() {
    setAnchor(undefined);
    search("");
  }
  function pick(item: string) {
    dismiss();
    choose(item);
  }
  const popup =
    anchor !== undefined ? (
      <Results
        mode={props.mode}
        anchor={anchor}
        options={options}
        value={value}
        index={index}
        highlight={highlight}
        dismiss={dismiss}
        pick={pick}
        query={query}
        search={(v) => {
          search(v);
          highlight(0);
        }}
      />
    ) : undefined;
  if (editable) {
    const field = combo ? t.comboboxInput : t.autocompleteInput;
    const edge = anchor ? t.inputFocused : t.inputControl;
    return (
      <textbox
        {...t.inputControl.surface}
        {...field.label}
        Size={new UDim2(1, 0, 0, t.inputControl.height)}
        TextXAlignment={Enum.TextXAlignment.Left}
        TextEditable={!props.disabled}
        Text={combo && anchor ? query : value}
        ClearTextOnFocus={false}
        PlaceholderText={combo && value !== "" ? value : props.placeholder}
        PlaceholderColor3={t.placeholder.label.TextColor3}
        Event={{
          Focused: open,
          InputBegan: (n, input) => {
            if (
              input.UserInputType === Enum.UserInputType.MouseButton1 &&
              n.IsFocused()
            )
              open(n);
          },
          FocusLost: (_, enter) => {
            if (enter && anchor && options[index] !== undefined)
              pick(options[index]);
          },
        }}
        Change={{
          Text: (n) => {
            if (!n.IsFocused()) return;
            if (combo) {
              if (query === n.Text) return;
              search(n.Text);
            } else {
              if (value === n.Text) return;
              choose(n.Text);
            }
            highlight(0);
            open(n);
          },
        }}
      >
        <Edges style={edge} />
        <uipadding
          PaddingLeft={new UDim(0, field.x + 1)}
          PaddingRight={new UDim(0, combo ? 28 : 12)}
        />
        {combo && (
          <frame BackgroundTransparency={1} Size={new UDim2(1, 28, 1, 0)}>
            <ChevronPair />
          </frame>
        )}
        {popup}
      </textbox>
    );
  }
  const s = command ? t.outline : t.selectTrigger;
  return (
    <textbutton
      {...s.surface}
      {...(command || value !== "" ? s : t.selectValue).label}
      AutoButtonColor={false}
      TextXAlignment={
        command ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left
      }
      Text={
        command
          ? (props.label ?? "Run command")
          : value !== ""
            ? value
            : (props.placeholder ?? "Choose")
      }
      Interactable={!props.disabled}
      Size={new UDim2(1, 0, 0, s.height)}
      Event={{ Activated: open }}
    >
      <Edges style={s} />
      {!command && <uipadding PaddingLeft={new UDim(0, s.x + 1)} />}
      {!command && <ChevronPair />}
      {popup}
    </textbutton>
  );
}

interface ResultsProps {
  mode: Mode;
  anchor: GuiObject;
  options: string[];
  value: string;
  index: number;
  highlight: (i: number) => void;
  dismiss: () => void;
  pick: (item: string) => void;
  query: string;
  search: (v: string) => void;
}
function Results({
  mode,
  anchor,
  options,
  value,
  index,
  highlight,
  dismiss,
  pick,
  query,
  search,
}: ResultsProps) {
  const t = React.useContext(Context);
  const command = mode === "command",
    isSelect = mode === "select",
    combo = mode === "combo";
  const item = command
    ? t.commandItem
    : isSelect
      ? t.selectItem
      : combo
        ? t.comboboxItem
        : t.autocompleteItem;
  const active = command
    ? t.commandHighlight
    : isSelect
      ? t.selectHighlight
      : combo
        ? t.comboboxHighlight
        : t.autocompleteHighlight;
  const list = command
    ? t.commandList
    : isSelect
      ? t.selectList
      : combo
        ? t.comboboxList
        : t.autocompleteList;
  const panel = command
    ? t.commandDialogPopup
    : combo
      ? t.comboboxPanel
      : isSelect
        ? t.selectPanel
        : t.autocompletePanel;
  const camera = game.GetService("Workspace").CurrentCamera!;
  const [screen, resize] = React.useState(camera.ViewportSize);
  const [origin, move] = React.useState(anchor.AbsolutePosition);
  const [size, scale] = React.useState(anchor.AbsoluteSize);
  const input = React.useRef<TextBox>();
  const scroll = React.useRef<ScrollingFrame>();
  const surface = React.useRef<Frame>();
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const header = command
    ? t.commandDialogPopup.height - t.commandPanel.height
    : 0;
  const pad = list.y + 1;
  const margin = command ? t.commandDialogViewport.x : 8;
  const width = math.min(
    command
      ? panel.width
      : size.X +
          panel.width -
          (isSelect
            ? t.selectTrigger
            : combo
              ? t.comboboxInputGroup
              : t.autocompleteInputGroup
          ).width,
    math.max(0, screen.X - 2 * margin),
  );
  const content = options.size() > 0 ? options.size() * item.height : 64;
  const top = origin.Y + inset.Y;
  const above = top - 12,
    below = screen.Y - top - size.Y - 12;
  const yPad = command
    ? math.max(
        16,
        (screen.Y * t.commandDialogViewport.y) / t.commandDialogViewport.height,
      )
    : 8;
  const available = command
    ? math.min(420, screen.Y - 2 * yPad)
    : isSelect
      ? screen.Y - 16
      : math.min(368, math.max(above, below));
  const height = math.min(
    content + header + 2 * pad - (command ? 1 : 0),
    math.max(0, available),
  );
  const x = command
    ? (screen.X - width) / 2
    : math.clamp(
        origin.X +
          (combo ? t.inputControl.stroke.Thickness : 0) +
          inset.X -
          (isSelect ? pad + item.x + 16 + item.gap - t.selectTrigger.x - 1 : 0),
        margin,
        math.max(margin, screen.X - width - margin),
      );
  const selected = math.max(0, options.indexOf(value));
  const y = command
    ? yPad
    : isSelect
      ? math.clamp(
          top + (size.Y - item.height) / 2 - pad - selected * item.height,
          8,
          math.max(8, screen.Y - height - 8),
        )
      : below >= height || below >= above
        ? top + size.Y + 4
        : top - height - 4;
  const motion = useMotion(1, panel, 0);
  React.useEffect(() => {
    const signals = [
      camera
        .GetPropertyChangedSignal("ViewportSize")
        .Connect(() => resize(camera.ViewportSize)),
      anchor
        .GetPropertyChangedSignal("AbsolutePosition")
        .Connect(() => move(anchor.AbsolutePosition)),
      anchor
        .GetPropertyChangedSignal("AbsoluteSize")
        .Connect(() => scale(anchor.AbsoluteSize)),
    ];
    input.current?.CaptureFocus();
    return () => signals.forEach((s) => s.Disconnect());
  }, [anchor, camera]);
  React.useEffect(() => {
    const area = scroll.current;
    if (!area) return;
    const offset = index * item.height;
    const low = math.max(0, offset + item.height - area.AbsoluteSize.Y);
    area.CanvasPosition = new Vector2(
      0,
      math.clamp(area.CanvasPosition.Y, low, math.max(low, offset)),
    );
  }, [index, height, query]);
  React.useEffect(() => {
    const connection = game
      .GetService("UserInputService")
      .InputBegan.Connect((key) => {
        const code = key.KeyCode;
        if (
          code === Enum.KeyCode.Escape ||
          code === Enum.KeyCode.ButtonB ||
          code === Enum.KeyCode.Tab
        )
          dismiss();
        else if (
          options.size() > 0 &&
          (code === Enum.KeyCode.Down || code === Enum.KeyCode.Up)
        )
          highlight(
            (index + (code === Enum.KeyCode.Down ? 1 : -1) + options.size()) %
              options.size(),
          );
        else if (
          isSelect &&
          code === Enum.KeyCode.Return &&
          options[index] !== undefined
        )
          pick(options[index]);
        else if (
          !command &&
          !isSelect &&
          (key.UserInputType === Enum.UserInputType.MouseButton1 ||
            key.UserInputType === Enum.UserInputType.Touch)
        ) {
          const p = new Vector2(key.Position.X, key.Position.Y);
          for (const node of [anchor, surface.current]) {
            if (!node) continue;
            const delta = p.sub(node.AbsolutePosition);
            if (
              delta.X >= 0 &&
              delta.Y >= 0 &&
              delta.X <= node.AbsoluteSize.X &&
              delta.Y <= node.AbsoluteSize.Y
            )
              return;
          }
          dismiss();
        }
      });
    return () => connection.Disconnect();
  });
  return createPortal(
    <screengui
      key="CossOverlay"
      DisplayOrder={100}
      ScreenInsets={Enum.ScreenInsets.None}
      ZIndexBehavior={Enum.ZIndexBehavior.Sibling}
      ResetOnSpawn={false}
    >
      {(command || isSelect) && (
        <textbutton
          key="Backdrop"
          Text=""
          AutoButtonColor={false}
          Size={full}
          BorderSizePixel={0}
          BackgroundColor3={t.commandDialogBackdrop.surface.BackgroundColor3}
          BackgroundTransparency={
            command ? t.commandDialogBackdrop.surface.BackgroundTransparency : 1
          }
          Event={{ Activated: dismiss }}
        />
      )}
      <frame
        key="Surface"
        ref={surface}
        {...panel.surface}
        Active
        ZIndex={2}
        Position={UDim2.fromOffset(x, y)}
        Size={UDim2.fromOffset(width, height)}
      >
        <Edges style={panel} />
        {command && <uiscale Scale={motion.map((f) => 0.98 + 0.02 * f)} />}
        {command && (
          <frame
            key="Header"
            {...t.commandTint.surface}
            Size={new UDim2(1, -2, 0, header + 12)}
            Position={UDim2.fromOffset(1, 1)}
          >
            <Edges style={t.commandTint} />
            <frame
              BackgroundTransparency={1}
              Size={new UDim2(1, 0, 0, header - 1)}
            >
              <Magnifier />
              <textbox
                ref={input}
                key="Search"
                {...t.commandField.label}
                BackgroundTransparency={1}
                Position={UDim2.fromOffset(t.commandField.x + 11, 0)}
                Size={new UDim2(1, -64, 1, 0)}
                TextXAlignment={Enum.TextXAlignment.Left}
                Text={query}
                ClearTextOnFocus={false}
                PlaceholderText="Search commands…"
                PlaceholderColor3={t.commandPlaceholder.label.TextColor3}
                Change={{ Text: (n) => search(n.Text) }}
                Event={{
                  FocusLost: (_, enter) => {
                    if (enter && options[index] !== undefined)
                      pick(options[index]);
                  },
                }}
              />
            </frame>
          </frame>
        )}
        <frame
          key="Panel"
          {...(command ? t.commandPanel : panel).surface}
          BackgroundTransparency={command ? 0 : 1}
          Position={UDim2.fromOffset(0, header)}
          Size={new UDim2(1, 0, 1, -header)}
        >
          {command && <Edges style={t.commandPanel} />}
          <scrollingframe
            key="Items"
            ref={scroll}
            BackgroundTransparency={1}
            BorderSizePixel={0}
            ScrollBarThickness={3}
            ScrollingDirection={Enum.ScrollingDirection.Y}
            Position={UDim2.fromOffset(pad, pad)}
            Size={new UDim2(1, -2 * pad, 1, -2 * pad + (command ? 1 : 0))}
            CanvasSize={UDim2.fromOffset(0, content)}
          >
            {options.size() === 0 ? (
              <textlabel
                {...t.placeholder.label}
                BackgroundTransparency={1}
                Size={full}
                Text="No results found."
              />
            ) : (
              options.map((v, i) => {
                const s = i === index ? active : item;
                return (
                  <textbutton
                    key={v}
                    {...s.surface}
                    {...s.label}
                    AutoButtonColor={false}
                    Text={v}
                    TextXAlignment={Enum.TextXAlignment.Left}
                    Position={UDim2.fromOffset(0, i * item.height)}
                    Size={new UDim2(1, 0, 0, item.height)}
                    Event={{
                      MouseMoved: () => {
                        if (i !== index) highlight(i);
                      },
                      Activated: () => pick(v),
                    }}
                  >
                    <Edges style={s} />
                    <uipadding
                      PaddingLeft={
                        new UDim(
                          0,
                          item.x + (isSelect || combo ? 16 + item.gap : 0),
                        )
                      }
                    />
                    {(isSelect || combo) && value === v && (
                      <textlabel
                        {...s.label}
                        key="Selected"
                        Text="✓"
                        BackgroundTransparency={1}
                        Position={UDim2.fromOffset(-24, 0)}
                        Size={new UDim2(0, 16, 1, 0)}
                      />
                    )}
                  </textbutton>
                );
              })
            )}
          </scrollingframe>
        </frame>
      </frame>
    </screengui>,
    game.GetService("Players").LocalPlayer.WaitForChild("PlayerGui"),
  );
}
export function Select(props: PickerProps) {
  return <Picker {...props} mode="select" />;
}
export function Combobox(props: PickerProps) {
  return <Picker {...props} mode="combo" />;
}
export function Autocomplete(props: PickerProps) {
  return <Picker {...props} mode="auto" />;
}
export function Command({
  actions,
  label,
}: {
  actions: Action[];
  label?: string;
}) {
  return (
    <Picker
      mode="command"
      label={label}
      items={actions.filter((a) => !a.disabled).map((a) => a.label)}
      value=""
      onValueChange={(v) => actions.find((a) => a.label === v)?.run()}
    />
  );
}
export function Composer({
  mentions,
  onSend,
}: {
  mentions: string[];
  onSend: (message: string) => void;
}) {
  const [message, edit] = React.useState("");
  const [revision, reset] = React.useState(0);
  const [leading, token] = message.match("^(.*)@([%w_]*)$");
  const filter = tostring(token ?? "").lower();
  return (
    <Stack>
      <Input
        key={tostring(revision)}
        placeholder="Write a note or mention @someone"
        value={message}
        onValueChange={edit}
      />
      {leading !== undefined && (
        <Stack order={1} pad={6} surface>
          {mentions
            .filter((v) => v.lower().sub(1, filter.size()) === filter)
            .map((v, i) => (
              <Button
                key={v}
                variant="ghost"
                text={"@" + v}
                order={i}
                onClick={() => edit(tostring(leading) + "@" + v + " ")}
              />
            ))}
        </Stack>
      )}
      <Button
        key="Send"
        order={2}
        text="Send"
        disabled={message.gsub("%s", "")[0] === ""}
        onClick={() => {
          onSend(message);
          edit("");
          reset((r) => r + 1);
        }}
      />
    </Stack>
  );
}
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export function Calendar({
  initial,
  onChange,
}: {
  initial?: DateTime;
  onChange?: (date: DateTime) => void;
}) {
  const t = React.useContext(Context);
  const [selected, set] = React.useState(initial ?? DateTime.now());
  const date = selected.ToUniversalTime();
  const [offset, navigate] = React.useState(date.Year * 12 + date.Month - 1);
  const year = math.floor(offset / 12),
    month = (offset % 12) + 1;
  const first = DateTime.fromUniversalTime(year, month, 1);
  const weekday = (math.floor(first.UnixTimestamp / 86400) + 4) % 7;
  return (
    <Stack gap={6}>
      <Row>
        <Button
          key="Previous"
          variant="ghost"
          text="‹"
          width={new UDim(0, 36)}
          onClick={() => navigate(offset - 1)}
        />
        <textlabel
          LayoutOrder={1}
          {...t.tabsTab.label}
          Text={months[month - 1] + " " + year}
          BackgroundTransparency={1}
          Size={new UDim2(1, -88, 1, 0)}
        />
        <Button
          key="Next"
          order={2}
          variant="ghost"
          text="›"
          width={new UDim(0, 36)}
          onClick={() => navigate(offset + 1)}
        />
      </Row>
      <frame
        BackgroundTransparency={1}
        LayoutOrder={1}
        Size={new UDim2(1, 0, 0, 224)}
      >
        <uigridlayout
          CellPadding={new UDim2()}
          CellSize={new UDim2(1 / 7, 0, 0, 32)}
          FillDirectionMaxCells={7}
          SortOrder={Enum.SortOrder.LayoutOrder}
        />
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((v, i) => (
          <textlabel
            key={v}
            LayoutOrder={i}
            Text={v}
            BackgroundTransparency={1}
            {...t.accordionPanel.label}
          />
        ))}
        {new Array<number>(42, 0).map((_, i) => {
          const d = DateTime.fromUnixTimestamp(
            first.UnixTimestamp + (i - weekday) * 86400,
          );
          const day = d.ToUniversalTime();
          const active =
            date.Year === day.Year &&
            date.Month === day.Month &&
            date.Day === day.Day;
          const s = active
            ? t.button
            : day.Month === month
              ? t.tabsTab
              : t.accordionPanel;
          return (
            <textbutton
              key={"Cell" + i}
              Text={tostring(day.Day)}
              LayoutOrder={i + 7}
              {...s.surface}
              {...s.label}
              Event={{
                Activated: () => {
                  set(d);
                  navigate(day.Year * 12 + day.Month - 1);
                  onChange?.(d);
                },
              }}
            >
              <Edges style={s} />
            </textbutton>
          );
        })}
      </frame>
    </Stack>
  );
}
