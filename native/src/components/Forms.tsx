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
import { Children, Row, Stack, Options, useSet } from "./Parts";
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
      {...t.label.label}
      Text={text}
      TextXAlignment={Enum.TextXAlignment.Left}
      BackgroundTransparency={1}
      AutoButtonColor={false}
      LayoutOrder={order}
      Size={new UDim2(width, new UDim(0, t.label.line))}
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
    <Stack order={order} gap={8}>
      <Label key="Label" text={label} order={-1} />
      {children}
      {(issue !== undefined || hint !== undefined) && (
        <FieldHint text={issue ?? hint ?? ""} error={issue !== undefined} />
      )}
    </Stack>
  );
}
function FieldHint({ text, error: invalid }: { text: string; error: boolean }) {
  const t = React.useContext(Context),
    s = t.fieldDescription;
  return (
    <textlabel
      {...(invalid ? t.destructiveButton : s).label}
      Text={text}
      TextXAlignment={Enum.TextXAlignment.Left}
      BackgroundTransparency={1}
      LayoutOrder={100}
      Size={new UDim2(1, 0, 0, s.line)}
      TextWrapped
      AutomaticSize={Enum.AutomaticSize.Y}
    />
  );
}
export function Fieldset({
  legend,
  children,
  order,
}: Children & { legend: string }) {
  const s = React.useContext(Context).fieldsetLegend;
  return (
    <Stack gap={24} order={order}>
      <textlabel
        {...s.label}
        Text={legend}
        LayoutOrder={-1}
        BackgroundTransparency={1}
        Size={new UDim2(1, 0, 0, s.line)}
        TextXAlignment={Enum.TextXAlignment.Left}
      />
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
    <Stack order={order} gap={16}>
      {children}
      <Button
        width={fill}
        key="Submit"
        text={submitLabel}
        order={100}
        onClick={onSubmit}
      />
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
    <Stack gap={12}>
      {items.map((item, i) => (
        <Row key={item} order={i} height={16}>
          <Checkbox
            key="Check"
            checked={values.includes(item)}
            disabled={disabled}
            onCheckedChange={() => toggle(item)}
          />
          <Label
            width={new UDim(1, -24)}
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
    <Stack gap={12}>
      {props.items.map((item, i) => {
        const checked = value === item;
        const size = t.radio.width;
        return (
          <textbutton
            key={item}
            Text=""
            BackgroundTransparency={1}
            Interactable={!props.disabled}
            LayoutOrder={i}
            Size={new UDim2(1, 0, 0, size)}
            Event={{ Activated: () => choose(item) }}
          >
            <frame
              {...(checked ? t.radioIndicator : t.radio).surface}
              Size={UDim2.fromOffset(size, size)}
            >
              <uicorner CornerRadius={new UDim(0.5, 0)} />
              <uistroke {...t.radio.stroke} />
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
  prefix?: string;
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
      {prefix !== undefined ? (
        <textlabel
          {...t.accordionPanel.label}
          Text={prefix}
          BackgroundTransparency={1}
          Size={new UDim2(0, 72, 1, 0)}
        />
      ) : (
        <frame
          BackgroundTransparency={1}
          Position={UDim2.fromOffset(11, 0)}
          Size={new UDim2(0, 16, 1, 0)}
        >
          <frame
            Position={new UDim2(0, 0, 0.5, -7)}
            Size={UDim2.fromOffset(11, 11)}
            BackgroundTransparency={1}
          >
            <uicorner CornerRadius={new UDim(0.5, 0)} />
            <uistroke
              Color={t.input.label.TextColor3}
              Transparency={0.2}
              Thickness={1.4}
            />
            <frame
              Position={UDim2.fromOffset(9, 11)}
              Rotation={45}
              Size={UDim2.fromOffset(6, 1.5)}
              BorderSizePixel={0}
              BackgroundColor3={t.input.label.TextColor3}
            />
          </frame>
        </frame>
      )}
      <textbox
        {...t.input.label}
        ClearTextOnFocus={false}
        Text=""
        PlaceholderText={placeholder}
        PlaceholderColor3={t.placeholder.label.TextColor3}
        TextXAlignment={Enum.TextXAlignment.Left}
        BackgroundTransparency={1}
        Position={UDim2.fromOffset(prefix !== undefined ? 72 : 32, 0)}
        Size={new UDim2(1, prefix !== undefined ? -82 : -42, 1, 0)}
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
    <frame
      {...t.numberFieldGroup.surface}
      Size={new UDim2(1, 0, 0, t.numberFieldGroup.height)}
    >
      <Edges style={t.numberFieldGroup} />
      <uilistlayout
        FillDirection={Enum.FillDirection.Horizontal}
        SortOrder={Enum.SortOrder.LayoutOrder}
        VerticalAlignment={Enum.VerticalAlignment.Center}
      />
      <Button
        key="Minus"
        text="−"
        variant="ghost"
        width={new UDim(0, t.numberFieldIncrement.width + 1)}
        disabled={value <= min}
        onClick={() => commit(value - step)}
      />
      <textbox
        key="Value"
        {...t.numberFieldInput.surface}
        {...t.numberFieldInput.label}
        Text={tostring(value)}
        LayoutOrder={1}
        Size={new UDim2(1, -2 * (t.numberFieldIncrement.width + 1), 1, -2)}
        Event={{
          FocusLost: (n) => {
            const v = math.clamp(tonumber(n.Text) ?? value, min, max);
            n.Text = tostring(v);
            commit(v);
          },
        }}
      />
      <Button
        key="Plus"
        text="+"
        variant="ghost"
        order={2}
        width={new UDim(0, t.numberFieldIncrement.width + 1)}
        disabled={value >= max}
        onClick={() => commit(value + step)}
      />
    </frame>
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
  const [focused, focus] = React.useState(false);
  const s = t.otpFieldInput,
    gap = t.otpField.gap;
  return (
    <frame Size={new UDim2(1, 0, 0, s.height)} BackgroundTransparency={1}>
      <uisizeconstraint
        MaxSize={new Vector2(length * (s.width + gap) - gap, s.height)}
      />
      {new Array<number>(length, 0).map((_, i) => (
        <textlabel
          key={tostring(i)}
          {...t.inputControl.surface}
          {...t.input.label}
          Text={code.sub(i + 1, i + 1)}
          Position={new UDim2(i / length, (gap * i) / length, 0, 0)}
          Size={new UDim2(1 / length, (-gap * (length - 1)) / length, 1, 0)}
        >
          <Edges style={focused && code.size() === i ? t.inputFocused : s} />
        </textlabel>
      ))}
      <textbox
        key="Digits"
        Event={{ Focused: () => focus(true), FocusLost: () => focus(false) }}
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
