import React from "@rbxts/react";
import {
  Context,
  Edges,
  Choice,
  Placement,
  fill,
  full,
  useChoice,
} from "./shared";
import { Children, Copy, Row, Stack, Options, useSet } from "./Parts";
import { Button, Checkbox } from "./Controls";

export function Label({
  text,
  order,
  onClick,
  width = fill,
}: Placement & { text: string; onClick?: () => void }) {
  const t = React.useContext(Context);
  return (
    <textbutton
      {...t.accordionTrigger.label}
      Text={text}
      TextXAlignment={Enum.TextXAlignment.Left}
      BackgroundTransparency={1}
      AutoButtonColor={false}
      LayoutOrder={order}
      Size={new UDim2(width, new UDim(0, 20))}
      Interactable={onClick !== undefined}
      Event={{ Activated: () => onClick?.() }}
    />
  );
}
export function Field({
  label,
  hint,
  error: issue,
  children,
  order,
}: Children & { label: string; hint?: string; error?: string }) {
  return (
    <Stack order={order} gap={6}>
      <Label key="Label" text={label} order={-1} />
      {children}
      {(issue !== undefined || hint !== undefined) && (
        <Copy
          key="Hint"
          text={issue ?? hint ?? ""}
          muted={!issue}
          order={100}
          wrap
        />
      )}
    </Stack>
  );
}
export function Fieldset({
  legend,
  children,
  order,
}: Children & { legend: string }) {
  return (
    <Stack pad={14} surface order={order}>
      <Label text={legend} order={-1} />
      {children}
    </Stack>
  );
}
export function Form({
  children,
  submitLabel = "Submit",
  onSubmit,
  order,
}: Children & { submitLabel?: string; onSubmit: () => void }) {
  return (
    <Stack order={order}>
      {children}
      <Button key="Submit" text={submitLabel} order={100} onClick={onSubmit} />
    </Stack>
  );
}
export function CheckboxGroup({
  items,
  initial = [],
  onChange,
  disabled,
}: Options & { initial?: string[]; onChange?: (values: string[]) => void }) {
  const { values, toggle } = useSet(initial, onChange);
  return (
    <Stack gap={4}>
      {items.map((item, i) => (
        <Row key={item} order={i} height={24}>
          <Checkbox
            key="Check"
            checked={values.includes(item)}
            disabled={disabled}
            onCheckedChange={() => toggle(item)}
          />
          <Label
            width={new UDim(1, -28)}
            key="Label"
            order={1}
            text={item}
            onClick={disabled ? undefined : () => toggle(item)}
          />
        </Row>
      ))}
    </Stack>
  );
}
export function RadioGroup(props: Options & Choice<string>) {
  const [value, choose] = useChoice(props, props.items[0]);
  const t = React.useContext(Context);
  return (
    <Stack gap={4}>
      {props.items.map((item, i) => {
        const checked = value === item;
        const size = t.checkbox.width;
        return (
          <textbutton
            key={item}
            Text=""
            BackgroundTransparency={1}
            Interactable={!props.disabled}
            LayoutOrder={i}
            Size={new UDim2(1, 0, 0, 24)}
            Event={{ Activated: () => choose(item) }}
          >
            <frame
              {...(checked ? t.checkboxIndicator : t.checkbox).surface}
              Position={UDim2.fromOffset(0, (24 - size) / 2)}
              Size={UDim2.fromOffset(size, size)}
            >
              <uicorner CornerRadius={new UDim(0.5, 0)} />
              <uistroke {...t.checkbox.stroke} />
              {checked && (
                <frame
                  key="Dot"
                  BackgroundColor3={t.body.surface.BackgroundColor3}
                  BorderSizePixel={0}
                  Position={UDim2.fromScale(0.25, 0.25)}
                  Size={UDim2.fromScale(0.5, 0.5)}
                >
                  <uicorner CornerRadius={new UDim(0.5, 0)} />
                </frame>
              )}
            </frame>
            <textlabel
              {...t.accordionTrigger.label}
              BackgroundTransparency={1}
              Text={item}
              TextXAlignment={Enum.TextXAlignment.Left}
              Position={UDim2.fromOffset(size + 8, 0)}
              Size={new UDim2(1, -size - 8, 1, 0)}
            />
          </textbutton>
        );
      })}
    </Stack>
  );
}
export function InputGroup({
  prefix,
  placeholder,
  onValueChange,
}: {
  prefix: string;
  placeholder?: string;
  onValueChange?: (v: string) => void;
}) {
  const t = React.useContext(Context);
  return (
    <frame
      {...t.inputControl.surface}
      Size={new UDim2(1, 0, 0, t.inputControl.height)}
    >
      <Edges style={t.inputControl} />
      <textlabel
        {...t.accordionPanel.label}
        Text={prefix}
        BackgroundTransparency={1}
        Size={new UDim2(0, 72, 1, 0)}
      />
      <textbox
        {...t.input.label}
        ClearTextOnFocus={false}
        Text=""
        PlaceholderText={placeholder}
        TextXAlignment={Enum.TextXAlignment.Left}
        BackgroundTransparency={1}
        Position={UDim2.fromOffset(72, 0)}
        Size={new UDim2(1, -82, 1, 0)}
        Change={{ Text: (n) => onValueChange?.(n.Text) }}
      />
    </frame>
  );
}
export function NumberField(
  props: Choice<number> & { min?: number; max?: number; step?: number },
) {
  const { min = 0, max = 100, step = 1 } = props;
  const [value, set] = useChoice(props, min);
  const t = React.useContext(Context);
  function commit(v: number) {
    set(math.clamp(v, min, max));
  }
  return (
    <Row gap={6}>
      <Button
        key="Minus"
        text="−"
        variant="outline"
        width={new UDim(0, 36)}
        disabled={value <= min}
        onClick={() => commit(value - step)}
      />
      <textbox
        key="Value"
        {...t.inputControl.surface}
        {...t.input.label}
        Text={tostring(value)}
        LayoutOrder={1}
        Size={new UDim2(1, -84, 1, 0)}
        Event={{
          FocusLost: (n) => {
            const v = math.clamp(tonumber(n.Text) ?? value, min, max);
            n.Text = tostring(v);
            commit(v);
          },
        }}
      >
        <Edges style={t.inputControl} />
      </textbox>
      <Button
        key="Plus"
        text="+"
        variant="outline"
        order={2}
        width={new UDim(0, 36)}
        disabled={value >= max}
        onClick={() => commit(value + step)}
      />
    </Row>
  );
}
export function OtpField({
  length = 6,
  onComplete,
}: {
  length?: number;
  onComplete?: (code: string) => void;
}) {
  const [code, setCode] = React.useState("");
  const t = React.useContext(Context);
  return (
    <frame Size={new UDim2(1, 0, 0, 42)} BackgroundTransparency={1}>
      <uisizeconstraint MaxSize={new Vector2(length * 48, 42)} />
      {new Array<number>(length, 0).map((_, i) => (
        <textlabel
          key={tostring(i)}
          {...t.inputControl.surface}
          {...t.input.label}
          Text={code.sub(i + 1, i + 1)}
          Position={UDim2.fromScale(i / length, 0)}
          Size={new UDim2(1 / length, -5, 1, 0)}
        >
          <Edges style={code.size() === i ? t.inputFocused : t.inputControl} />
        </textlabel>
      ))}
      <textbox
        key="Digits"
        Text=""
        Size={full}
        BackgroundTransparency={1}
        TextTransparency={1}
        ClearTextOnFocus={false}
        ZIndex={2}
        Change={{
          Text: (n) => {
            const [digits] = n.Text.gsub("%D", "");
            const v = digits.sub(1, length);
            if (n.Text !== v) {
              n.Text = v;
              return;
            }
            setCode(v);
            if (v.size() === length && code !== v) onComplete?.(v);
          },
        }}
      />
    </frame>
  );
}
