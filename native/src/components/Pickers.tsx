import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import {
  Context,
  PageActive,
  Edges,
  Choice,
  useChoice,
  center,
  full,
  useMotion,
} from "./shared";
import { Action, Stack, Options, Row } from "./Parts";
import { Button } from "./Controls";

type PickerProps = Options &
  Choice<string> & { placeholder?: string; alignItemWithTrigger?: boolean };
export type CommandAction = Action & { group?: string; shortcut?: string };
interface CommandConfig {
  actions: CommandAction[];
  footer?: boolean;
  hotkey?: Enum.KeyCode;
  placeholder?: string;
}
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
              Size={UDim2.fromOffset(5, 1)}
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

function Picker(
  props: PickerProps & { mode: Mode; label?: string; config?: CommandConfig },
) {
  const t = React.useContext(Context);
  const [value, choose] = useChoice(props, "");
  const [query, search] = React.useState("");
  const [anchor, setAnchor] = React.useState<GuiObject>();
  const [index, highlight] = React.useBinding(0);
  const command = props.mode === "command",
    combo = props.mode === "combo",
    auto = props.mode === "auto";
  const editable = combo || auto;
  const filter = (auto ? value : query).lower();
  const options =
    filter === ""
      ? props.items
      : props.items.filter(
          (v) => v.lower().find(filter, 1, true)[0] !== undefined,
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
  const trigger = React.useRef<TextButton>();
  const active = React.useContext(PageActive);
  const hotkey = props.config?.hotkey;
  React.useEffect(() => {
    if (!active && anchor) dismiss();
  }, [active, anchor]);
  React.useEffect(() => {
    if (!hotkey || !active) return;
    const u = game.GetService("UserInputService");
    const connection = u.InputBegan.Connect((key) => {
      if (
        key.KeyCode === hotkey &&
        trigger.current &&
        [
          Enum.KeyCode.LeftControl,
          Enum.KeyCode.RightControl,
          Enum.KeyCode.LeftMeta,
          Enum.KeyCode.RightMeta,
        ].some((k) => u.IsKeyDown(k))
      ) {
        if (anchor) dismiss();
        else if (!u.GetFocusedTextBox()) open(trigger.current);
      }
    });
    return () => connection.Disconnect();
  }, [hotkey, anchor, active]);
  const popup =
    anchor !== undefined ? (
      <Results
        mode={props.mode}
        alignItemWithTrigger={props.alignItemWithTrigger}
        config={props.config}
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
            if (enter && anchor && options[index.getValue()] !== undefined)
              pick(options[index.getValue()]);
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
      ref={trigger}
      {...s.surface}
      {...(command || value !== "" ? s : t.selectValue).label}
      AutoButtonColor={false}
      TextXAlignment={
        command && hotkey === undefined
          ? Enum.TextXAlignment.Center
          : Enum.TextXAlignment.Left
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
      {command && hotkey !== undefined && (
        <uisizeconstraint MaxSize={new Vector2(240, s.height)} />
      )}
      {(!command || hotkey !== undefined) && (
        <uipadding PaddingLeft={new UDim(0, s.x + 1)} />
      )}
      {!command && <ChevronPair />}
      {command && hotkey !== undefined && (
        <frame
          AnchorPoint={center}
          Position={new UDim2(1, -34, 0.5, 0)}
          Size={UDim2.fromOffset(44, 20)}
          BackgroundTransparency={1}
        >
          <uilistlayout
            FillDirection={Enum.FillDirection.Horizontal}
            Padding={new UDim(0, 4)}
            HorizontalAlignment={Enum.HorizontalAlignment.Center}
            SortOrder={Enum.SortOrder.LayoutOrder}
          />
          {["⌘", hotkey.Name].map((key, i) => (
            <textlabel
              key={key}
              {...t.kbd.surface}
              {...t.kbd.label}
              Text={key}
              LayoutOrder={i}
              Size={UDim2.fromOffset(20, 20)}
            >
              <Edges style={t.kbd} />
            </textlabel>
          ))}
        </frame>
      )}
      {popup}
    </textbutton>
  );
}

interface ResultsProps {
  alignItemWithTrigger?: boolean;
  config?: CommandConfig;
  mode: Mode;
  anchor: GuiObject;
  options: string[];
  value: string;
  index: React.Binding<number>;
  highlight: (i: number) => void;
  dismiss: () => void;
  pick: (item: string) => void;
  query: string;
  search: (v: string) => void;
}
function Results({
  alignItemWithTrigger = true,
  config,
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
  const [atEnd, endReached] = React.useState(false);
  const [screen, resize] = React.useState(camera.ViewportSize);
  const [origin, move] = React.useState(anchor.AbsolutePosition);
  const [size, scale] = React.useState(anchor.AbsoluteSize);
  const input = React.useRef<TextBox>();
  const scroll = React.useRef<ScrollingFrame>();
  const surface = React.useRef<Frame>();
  const [inset] = game.GetService("GuiService").GetGuiInset();
  const header = command ? t.commandHeader.height + 1 : 0;
  const footer = config?.footer ? t.commandFooter.height + 1 : 0;
  const pad = list.y + 1;
  const margin = command ? t.commandDialogViewport.x : 8;
  const aligned = isSelect && alignItemWithTrigger;
  const width = math.min(
    command
      ? panel.width
      : isSelect && !aligned
        ? size.X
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
  const actions = config?.actions;
  const starts = new Map<number, string>();
  let content = 0;
  let lastGroup: string | undefined;
  const rows = options.map((label, i) => {
    const action = actions?.find((a) => a.label === label);
    if (action?.group !== undefined && lastGroup !== action.group) {
      if (i > 0) content += 2 * list.y + t.commandSeparator.height;
      starts.set(i, action.group);
      content += t.commandGroupLabel.height;
    }
    lastGroup = action?.group;
    const top = content;
    content += item.height;
    return { top, shortcut: action?.shortcut };
  });
  if (!options.size()) content = 64;
  const top = origin.Y + inset.Y;
  const above = top - 12 - (isSelect && !aligned ? inset.Y : 0),
    below = screen.Y - top - size.Y - 12;
  const yPad = command
    ? math.max(
        16,
        (screen.Y * t.commandDialogViewport.y) / t.commandDialogViewport.height,
      )
    : 8;
  const available = command
    ? math.min(t.commandDialogPopup.height, screen.Y - 2 * yPad)
    : aligned
      ? screen.Y - 16
      : math.min(368, math.max(above, below));
  const height = math.min(
    content + header + footer + 2 * pad - (command ? 1 : 0),
    math.max(0, available),
  );
  const overflow = content + header + footer + 2 * pad - 1 > height;
  const x = command
    ? (screen.X - width) / 2
    : math.clamp(
        origin.X +
          (combo ? t.inputControl.stroke.Thickness : 0) +
          inset.X -
          (aligned ? pad + item.x + 16 + item.gap - t.selectTrigger.x - 1 : 0),
        margin,
        math.max(margin, screen.X - width - margin),
      );
  const selected = math.max(0, options.indexOf(value));
  const y = command
    ? yPad
    : aligned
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
  function reveal(row: number) {
    const area = scroll.current;
    if (!area) return;
    const offset = rows[row]?.top ?? 0;
    const low = math.max(
      0,
      offset + item.height + (command ? list.y : 0) - area.AbsoluteSize.Y,
    );
    area.CanvasPosition = new Vector2(
      0,
      row === 0
        ? 0
        : math.clamp(area.CanvasPosition.Y, low, math.max(low, offset)),
    );
  }
  React.useLayoutEffect(() => reveal(index.getValue()), [height, query, value]);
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
        ) {
          const row =
            (index.getValue() +
              (code === Enum.KeyCode.Down ? 1 : -1) +
              options.size()) %
            options.size();
          highlight(row);
          reveal(row);
        } else if (
          isSelect &&
          code === Enum.KeyCode.Return &&
          options[index.getValue()] !== undefined
        )
          pick(options[index.getValue()]);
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
                PlaceholderText={config?.placeholder ?? "Search commands…"}
                PlaceholderColor3={t.commandPlaceholder.label.TextColor3}
                Change={{ Text: (n) => search(n.Text) }}
                Event={{
                  FocusLost: (_, enter) => {
                    if (enter && options[index.getValue()] !== undefined)
                      pick(options[index.getValue()]);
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
          Size={new UDim2(1, 0, 1, -header - footer)}
        >
          {command && <Edges style={t.commandPanel} />}
          <scrollingframe
            key="Items"
            ref={scroll}
            BackgroundTransparency={1}
            BorderSizePixel={0}
            ScrollBarThickness={command ? 0 : 3}
            Change={{
              CanvasPosition: (n) =>
                endReached(
                  n.CanvasPosition.Y + n.AbsoluteSize.Y >=
                    n.AbsoluteCanvasSize.Y - 1,
                ),
            }}
            ScrollingDirection={Enum.ScrollingDirection.Y}
            Position={UDim2.fromOffset(pad, pad)}
            Size={
              new UDim2(
                1,
                -2 * pad - (command && overflow ? 4 : 0),
                1,
                command ? -pad : -2 * pad,
              )
            }
            CanvasSize={UDim2.fromOffset(0, content + (command ? list.y : 0))}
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
                const s = item;
                return (
                  <textbutton
                    key={v}
                    {...active.surface}
                    BackgroundTransparency={index.map((row) =>
                      row === i
                        ? active.surface.BackgroundTransparency
                        : item.surface.BackgroundTransparency,
                    )}
                    {...(command ? t.accordionTrigger : s).label}
                    AutoButtonColor={false}
                    Text={v}
                    TextXAlignment={Enum.TextXAlignment.Left}
                    Position={UDim2.fromOffset(0, rows[i].top)}
                    Size={new UDim2(1, 0, 0, item.height)}
                    Event={{
                      MouseMoved: () => {
                        if (i !== index.getValue()) highlight(i);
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
                    {starts.has(i) && (
                      <textlabel
                        key="GroupLabel"
                        {...t.commandGroupLabel.label}
                        Text={starts.get(i)}
                        TextXAlignment={Enum.TextXAlignment.Left}
                        BackgroundTransparency={1}
                        Position={UDim2.fromOffset(
                          0,
                          -t.commandGroupLabel.height,
                        )}
                        Size={new UDim2(1, 0, 0, t.commandGroupLabel.height)}
                      >
                        {i > 0 && (
                          <frame
                            key="Separator"
                            {...t.commandSeparator.surface}
                            Position={UDim2.fromOffset(
                              0,
                              -list.y - t.commandSeparator.height,
                            )}
                            Size={
                              new UDim2(
                                1,
                                -item.x,
                                0,
                                t.commandSeparator.height,
                              )
                            }
                          />
                        )}
                      </textlabel>
                    )}
                    {rows[i].shortcut !== undefined && (
                      <textlabel
                        key="Shortcut"
                        {...t.commandShortcut.label}
                        TextSize={t.commandShortcut.label.TextSize + 1}
                        Text={rows[i].shortcut}
                        TextXAlignment={Enum.TextXAlignment.Right}
                        BackgroundTransparency={1}
                        Size={new UDim2(1, -item.x, 1, 0)}
                      />
                    )}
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
          {command && overflow && !atEnd && (
            <frame
              key="Fade"
              ZIndex={3}
              Position={new UDim2(0, 1, 1, -20)}
              Size={new UDim2(1, -2, 0, 20)}
              {...t.commandPanel.surface}
            >
              <uigradient
                Rotation={90}
                Transparency={new NumberSequence(1, 0)}
              />
            </frame>
          )}
        </frame>
        {footer > 0 && (
          <frame
            {...t.commandPanel.surface}
            Position={new UDim2(0, 1, 1, -footer - 16)}
            Size={new UDim2(1, -2, 0, 16)}
            ZIndex={0}
          />
        )}
        {footer > 0 && <CommandFooter height={footer} />}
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
function CommandFooter({ height }: { height: number }) {
  const t = React.useContext(Context),
    f = t.commandFooter;
  return (
    <frame
      key="Footer"
      {...t.commandTint.surface}
      Position={new UDim2(0, 1, 1, -height)}
      Size={new UDim2(1, -2, 0, height - 1)}
    >
      <Edges style={t.commandTint} />

      <frame
        key="Rule"
        BackgroundColor3={f.stroke.Color}
        BackgroundTransparency={f.stroke.Transparency}
        BorderSizePixel={0}
        Size={new UDim2(1, 0, 0, 1)}
      />
      {["↑", "↓", "Navigate", "↵", "Open", "Esc", "Close"].map((v, i) => {
        const key = i === 0 || i === 1 || i === 3 || i === 5;
        const w = [20, 20, 54, 20, 38, 28, 32][i];
        const right = i >= 5;
        return (
          <textlabel
            key={v}
            {...(key ? t.kbd : f).label}
            {...(key ? t.kbd : f).surface}
            Text={i === 3 ? "" : v}
            TextXAlignment={
              key ? Enum.TextXAlignment.Center : Enum.TextXAlignment.Left
            }
            AnchorPoint={new Vector2(0, 0.5)}
            Position={
              new UDim2(
                right ? 1 : 0,
                [0, 24, 52, 120, 148, -68, -32][i] + (right ? -f.x : f.x),
                0.5,
                0,
              )
            }
            Size={UDim2.fromOffset(w, t.kbd.height)}
          >
            {key && <Edges style={t.kbd} />}
            {i === 3 && (
              <frame
                BackgroundColor3={f.label.TextColor3}
                BorderSizePixel={0}
                Position={UDim2.fromOffset(6, 11)}
                Size={UDim2.fromOffset(8, 1)}
              >
                <frame
                  BorderSizePixel={0}
                  BackgroundColor3={f.label.TextColor3}
                  Position={UDim2.fromOffset(7, -5)}
                  Size={UDim2.fromOffset(1, 5)}
                />
                {[-1, 1].map((d) => (
                  <frame
                    key={tostring(d)}
                    Position={UDim2.fromOffset(-1, d * 1.4)}
                    Size={UDim2.fromOffset(4, 1)}
                    Rotation={45 * d}
                    BackgroundColor3={f.label.TextColor3}
                    BorderSizePixel={0}
                  />
                ))}
              </frame>
            )}
          </textlabel>
        );
      })}
    </frame>
  );
}
export function Command(props: CommandConfig & { label?: string }) {
  const { actions, label } = props;
  return (
    <Picker
      mode="command"
      label={label}
      config={props}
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
  const t = React.useContext(Context);
  const [message, edit] = React.useState("");
  const editor = React.useRef<TextBox>();
  const [leading, token] = message.match("^(.*)@([%w_]*)$");
  const filter = tostring(token ?? "").lower();
  return (
    <Stack>
      <frame {...t.inputControl.surface} Size={new UDim2(1, 0, 0, 96)}>
        <Edges style={t.inputControl} />
        <textbox
          key="Editor"
          ref={editor}
          {...t.input.label}
          Text={message}
          PlaceholderText="Write a message..."
          PlaceholderColor3={t.placeholder.label.TextColor3}
          TextXAlignment={Enum.TextXAlignment.Left}
          TextYAlignment={Enum.TextYAlignment.Top}
          MultiLine
          TextWrapped
          ClearTextOnFocus={false}
          BackgroundTransparency={1}
          Position={UDim2.fromOffset(12, 10)}
          Size={new UDim2(1, -24, 1, -54)}
          Change={{ Text: (n) => edit(n.Text) }}
        />
        <textbutton
          key="Mention"
          Text="@"
          {...t.input.label}
          BackgroundTransparency={1}
          Position={new UDim2(0, 8, 1, -40)}
          Size={UDim2.fromOffset(32, 32)}
          Event={{
            Activated: () => {
              edit(message + "@");
              editor.current?.CaptureFocus();
            },
          }}
        />
        <textbutton
          key="Send"
          {...t.button.surface}
          {...t.button.label}
          Text="↑"
          TextSize={20}
          Position={new UDim2(1, -40, 1, -40)}
          Size={UDim2.fromOffset(32, 32)}
          BackgroundTransparency={message === "" ? 0.36 : 0}
          Interactable={message.gsub("%s", "")[0] !== ""}
          Event={{
            Activated: () => {
              onSend(message);
              edit("");
            },
          }}
        >
          <Edges style={t.button} />
        </textbutton>
      </frame>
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
  const date = selected.ToLocalTime();
  const today = DateTime.now().ToLocalTime();
  const [offset, navigate] = React.useState(date.Year * 12 + date.Month - 1);
  const year = math.floor(offset / 12),
    month = (offset % 12) + 1;
  const first = DateTime.fromUniversalTime(year, month, 1);
  const weekday = (math.floor(first.UnixTimestamp / 86400) + 4) % 7;
  return (
    <Stack gap={4}>
      <Row height={36}>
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
        Size={new UDim2(1, 0, 0, 264)}
      >
        <uigridlayout
          CellPadding={UDim2.fromOffset(0, 2)}
          CellSize={new UDim2(1 / 7, 0, 0, 36)}
          FillDirectionMaxCells={7}
          SortOrder={Enum.SortOrder.LayoutOrder}
        />
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((v, i) => (
          <textlabel
            key={v}
            LayoutOrder={i}
            Text={v}
            BackgroundTransparency={1}
            {...t.fieldDescription.label}
          />
        ))}
        {new Array<number>(42, 0).map((_, i) => {
          const day = DateTime.fromUnixTimestamp(
            first.UnixTimestamp + (i - weekday) * 86400,
          ).ToUniversalTime();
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
                  const d = DateTime.fromLocalTime(
                    day.Year,
                    day.Month,
                    day.Day,
                    12,
                  );
                  set(d);
                  navigate(day.Year * 12 + day.Month - 1);
                  onChange?.(d);
                },
              }}
            >
              <Edges style={s} />
              {today.Day === day.Day &&
                today.Month === day.Month &&
                today.Year === day.Year && (
                  <frame
                    Position={new UDim2(0.5, -1.5, 1, -7)}
                    Size={UDim2.fromOffset(3, 3)}
                    BorderSizePixel={0}
                    BackgroundColor3={s.label.TextColor3}
                  >
                    <uicorner />
                  </frame>
                )}
            </textbutton>
          );
        })}
      </frame>
    </Stack>
  );
}
