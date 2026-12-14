import React from "@rbxts/react";
import {
  Context,
  Edges,
  Placement,
  center,
  fill,
  full,
  useChoice,
  useMotion,
  useTextWidth,
} from "./shared";

interface ToggleProps extends Placement {
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  disabled?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}
function ToggleLabel({
  text,
  x,
  toggle,
  disabled,
}: {
  text: string;
  x: number;
  toggle: () => void;
  disabled?: boolean;
}) {
  const t = React.useContext(Context);
  return (
    <textbutton
      key="Label"
      {...t.label.label}
      TextXAlignment={Enum.TextXAlignment.Left}
      Text={text}
      BackgroundTransparency={1}
      Position={new UDim2(1, x, 0.5, -12)}
      Size={UDim2.fromOffset(0, 24)}
      AutomaticSize={Enum.AutomaticSize.X}
      Interactable={!disabled}
      Event={{ Activated: toggle }}
    />
  );
}
function useToggle(props: ToggleProps) {
  return useChoice(
    {
      value: props.checked,
      defaultValue: props.defaultChecked,
      onValueChange: props.onCheckedChange,
    },
    false,
  );
}
export function Switch(props: ToggleProps) {
  const t = React.useContext(Context);
  const [on, set] = useToggle(props);
  const base = t.switch,
    thumb = t.switchThumb;
  const x = useMotion(on ? base.width - thumb.width - base.x : base.x, thumb);
  const bg = useMotion(on ? 1 : 0, base);
  const a = base.surface,
    b = t.checked.surface;
  return (
    <textbutton
      Text=""
      AutoButtonColor={false}
      LayoutOrder={props.order}
      BorderSizePixel={0}
      Interactable={!props.disabled}
      Size={UDim2.fromOffset(base.width, base.height)}
      BackgroundColor3={bg.map((f) =>
        a.BackgroundColor3.Lerp(b.BackgroundColor3, f),
      )}
      BackgroundTransparency={bg.map(
        (f) =>
          1 -
          (1 -
            a.BackgroundTransparency +
            (a.BackgroundTransparency - b.BackgroundTransparency) * f) *
            (props.disabled ? t.disabled.opacity : 1),
      )}
      Event={{ Activated: () => set(!on) }}
    >
      <Edges style={base} />
      {props.label !== undefined && (
        <ToggleLabel
          text={props.label}
          x={t.label.gap}
          disabled={props.disabled}
          toggle={() => set(!on)}
        />
      )}
      <frame
        key="Thumb"
        {...thumb.surface}
        Position={x.map((v) => UDim2.fromOffset(v, base.y))}
        Size={UDim2.fromOffset(thumb.width, thumb.height)}
      >
        <Edges style={thumb} />
      </frame>
    </textbutton>
  );
}

export function Checkbox(props: ToggleProps) {
  const t = React.useContext(Context);
  const [on, set] = useToggle(props);
  const s = on ? t.checkboxIndicator : t.checkbox;
  return (
    <textbutton
      Text=""
      {...s.surface}
      LayoutOrder={props.order}
      Interactable={!props.disabled}
      AutoButtonColor={false}
      Size={UDim2.fromOffset(s.width, s.height)}
      Event={{ Activated: () => set(!on) }}
    >
      <Edges style={s} />
      {props.label !== undefined && (
        <ToggleLabel
          text={props.label}
          x={t.label.gap}
          disabled={props.disabled}
          toggle={() => set(!on)}
        />
      )}
      {on && (
        <frame key="Check" Size={full} BackgroundTransparency={1}>
          <frame
            AnchorPoint={center}
            Position={UDim2.fromScale(0.37, 0.58)}
            Size={new UDim2(0.25, 0, 0, 2)}
            Rotation={45}
            BorderSizePixel={0}
            BackgroundColor3={s.label.TextColor3}
          />
          <frame
            AnchorPoint={center}
            Position={UDim2.fromScale(0.59, 0.48)}
            Size={new UDim2(0.47, 0, 0, 2)}
            Rotation={-50}
            BorderSizePixel={0}
            BackgroundColor3={s.label.TextColor3}
          />
        </frame>
      )}
    </textbutton>
  );
}

const variants = {
  default: ["defaultButton", "defaultPressed"],
  outline: ["outlineButton", "outlinePressed"],
  ghost: ["ghostButton", "ghostPressed"],
  secondary: ["secondaryButton", "secondaryPressed"],
  destructive: ["destructiveButton", "destructivePressed"],
  "destructive-outline": [
    "destructive_outlineButton",
    "destructive_outlinePressed",
  ],
  link: ["linkButton", "linkPressed"],
} as const;
interface ButtonProps extends Placement {
  text: string;
  disabled?: boolean;
  onClick?: () => void;
  variant?: keyof typeof variants;
}
export function Button({
  order,
  width,
  text,
  disabled,
  onClick,
  variant,
}: ButtonProps) {
  const t = React.useContext(Context);
  const [hover, setHover] = React.useState(false);
  const [pressed, setPressed] = React.useState(false);
  const pair = variants[variant ?? "default"];
  const s = t[pair[!disabled && (hover || pressed) ? 1 : 0]];
  const pad = new UDim(0, s.x + s.stroke.Thickness);
  const natural = useTextWidth(text, t[pair[0]]);
  const w = width ?? (natural === undefined ? undefined : new UDim(0, natural));
  return (
    <textbutton
      {...s.surface}
      {...s.label}
      Text={text}
      LayoutOrder={order}
      AutoButtonColor={false}
      Interactable={!disabled}
      AutomaticSize={w ? Enum.AutomaticSize.None : Enum.AutomaticSize.X}
      Size={new UDim2(w ?? new UDim(), new UDim(0, s.height))}
      Event={{
        Activated: () => onClick?.(),
        MouseEnter: () => setHover(true),
        MouseLeave: () => {
          setHover(false);
          setPressed(false);
        },
        MouseButton1Down: () => setPressed(true),
        MouseButton1Up: () => setPressed(false),
      }}
    >
      <Edges style={s} />
      <uipadding PaddingLeft={pad} PaddingRight={pad} />
    </textbutton>
  );
}
export function Badge({ order, text }: Placement & { text: string }) {
  const s = React.useContext(Context).badge;
  const pad = new UDim(0, s.x + s.stroke.Thickness);
  const width = useTextWidth(text, s);
  return (
    <textlabel
      {...s.surface}
      {...s.label}
      Text={text}
      LayoutOrder={order}
      AutomaticSize={width ? Enum.AutomaticSize.None : Enum.AutomaticSize.X}
      Size={UDim2.fromOffset(width ?? 0, s.height)}
    >
      <Edges style={s} />
      <uipadding PaddingLeft={pad} PaddingRight={pad} />
    </textlabel>
  );
}
export function Separator({ order, width = fill }: Placement) {
  const s = React.useContext(Context).separator;
  return (
    <frame
      {...s.surface}
      LayoutOrder={order}
      Size={new UDim2(width, new UDim(0, s.height))}
    />
  );
}
export function Progress({
  value,
  max = 100,
  width = fill,
  order,
}: Placement & { value: number; max?: number }) {
  const t = React.useContext(Context);
  const s = t.progressTrack;
  const amount = useMotion(math.clamp(value / max, 0, 1), t.progressIndicator);
  return (
    <frame
      {...s.surface}
      LayoutOrder={order}
      Size={new UDim2(width, new UDim(0, s.height))}
    >
      <Edges style={s} />
      <frame
        {...t.progressIndicator.surface}
        Size={amount.map((v) => UDim2.fromScale(v, 1))}
      >
        <Edges style={s} />
      </frame>
    </frame>
  );
}
interface InputProps extends Placement {
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
  onValueChange?: (value: string) => void;
}
function Field({
  order,
  width = fill,
  value,
  defaultValue = "",
  placeholder,
  disabled,
  onValueChange,
  multi,
}: InputProps & { multi?: boolean }) {
  const t = React.useContext(Context);
  const [focused, setFocused] = React.useState(false);
  const s = multi
    ? focused
      ? t.textareaFocused
      : t.textareaControl
    : focused
      ? t.inputFocused
      : t.inputControl;
  const input = multi ? t.textarea : t.input;
  const pad = new UDim(0, input.x + s.stroke.Thickness);
  return (
    <textbox
      {...s.surface}
      {...input.label}
      Text={value ?? defaultValue}
      LayoutOrder={order}
      MultiLine={multi === true}
      TextWrapped={multi === true}
      ClearTextOnFocus={false}
      TextEditable={!disabled}
      TextXAlignment={Enum.TextXAlignment.Left}
      TextYAlignment={
        multi ? Enum.TextYAlignment.Top : Enum.TextYAlignment.Center
      }
      PlaceholderText={placeholder}
      PlaceholderColor3={t.placeholder.label.TextColor3}
      ClipsDescendants={true}
      Size={new UDim2(width, new UDim(0, s.height))}
      Event={{
        Focused: () => setFocused(true),
        FocusLost: () => setFocused(false),
      }}
      Change={{
        Text: (node) => {
          if (node.Text !== value) onValueChange?.(node.Text);
        },
      }}
    >
      <Edges style={s} />
      <uipadding
        PaddingLeft={pad}
        PaddingRight={pad}
        PaddingTop={new UDim(0, input.y)}
      />
    </textbox>
  );
}
export function Input(props: InputProps) {
  return <Field {...props} />;
}
export function Textarea(props: InputProps) {
  return <Field {...props} multi />;
}
