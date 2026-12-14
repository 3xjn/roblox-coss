import React from "@rbxts/react";
import { Context, Edges, Choice, useChoice, fill } from "./shared";
import { Action, Copy, Stack, Options, Row } from "./Parts";
import { Overlay } from "./Overlays";
import { Button, Input } from "./Controls";
import { ScrollArea } from "./Navigation";

type PickerProps = Options & Choice<string> & { placeholder?: string };
function Picker(
  props: PickerProps & {
    mode: "select" | "combo" | "auto" | "command";
    label?: string;
  },
) {
  const t = React.useContext(Context);
  const [selected, choose] = useChoice(props, "");
  const [query, search] = React.useState("");
  const [anchor, setAnchor] = React.useState<GuiObject>();
  const free = props.mode === "auto";
  const command = props.mode === "command";
  const filter = free ? selected : query;
  const options = props.items.filter(
    (v) => v.lower().find(filter.lower(), 1, true)[0] !== undefined,
  );
  const dismiss = () => {
    setAnchor(undefined);
    search("");
  };
  function pick(item: string) {
    dismiss();
    choose(item);
  }
  const results = (
    <ScrollArea order={1} height={156}>
      {options.size() === 0 ? (
        <Copy text="No results" muted />
      ) : (
        options.map((v, i) => (
          <Button
            key={v}
            text={v === selected ? "✓  " + v : v}
            width={new UDim(1, -6)}
            variant={selected === v ? "outline" : "ghost"}
            order={i}
            onClick={() => pick(v)}
          />
        ))
      )}
    </ScrollArea>
  );
  if (free)
    return (
      <Stack>
        <textbox
          key="Search"
          {...t.inputControl.surface}
          {...t.input.label}
          Text={selected}
          ClearTextOnFocus={false}
          TextXAlignment={Enum.TextXAlignment.Left}
          PlaceholderText={props.placeholder}
          TextEditable={!props.disabled}
          Size={new UDim2(1, 0, 0, t.inputControl.height)}
          Event={{
            Focused: (n) => setAnchor(n),
            FocusLost: (_, enter) => {
              if (enter && options.size() > 0) pick(options[0]);
              else if (enter) dismiss();
            },
          }}
          Change={{
            Text: (n) => {
              if (n.Text !== selected) choose(n.Text);
            },
          }}
        >
          <Edges style={t.inputControl} />
          <uipadding PaddingLeft={new UDim(0, 10)} />
        </textbox>
        {anchor !== undefined && (
          <Stack order={1} pad={8} surface>
            {results}
            <Button order={2} text="Close" variant="ghost" onClick={dismiss} />
          </Stack>
        )}
      </Stack>
    );
  const searchable = props.mode !== "select";
  return (
    <textbutton
      {...t.outline.surface}
      {...t.outline.label}
      AutoButtonColor={false}
      Text={
        command
          ? (props.label ?? "Run command")
          : selected !== ""
            ? selected
            : (props.placeholder ?? "Choose")
      }
      Interactable={!props.disabled}
      Size={new UDim2(1, 0, 0, t.button.height)}
      Event={{ Activated: (n) => setAnchor(n) }}
    >
      <Edges style={t.outline} />
      {!command && (
        <frame
          BackgroundTransparency={1}
          Position={new UDim2(1, -28, 0.5, -8)}
          Size={UDim2.fromOffset(16, 16)}
        >
          {[-1, 1].map((d) => (
            <frame
              key={tostring(d)}
              BorderSizePixel={0}
              AnchorPoint={new Vector2(0.5, 0.5)}
              Position={UDim2.fromScale(0.5 + d * 0.13, 0.5)}
              Rotation={-45 * d}
              Size={new UDim2(0.4, 0, 0, 1)}
              BackgroundColor3={t.outline.label.TextColor3}
            />
          ))}
        </frame>
      )}
      {anchor !== undefined && (
        <Overlay
          kind={command ? "dialog" : "popup"}
          anchor={anchor}
          dismiss={dismiss}
          width={command ? 420 : anchor.AbsoluteSize.X}
          height={searchable ? 238 : 186}
        >
          {searchable && (
            <Input
              key="Search"
              placeholder="Search…"
              value={query}
              onValueChange={search}
            />
          )}
          {results}
        </Overlay>
      )}
    </textbutton>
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
