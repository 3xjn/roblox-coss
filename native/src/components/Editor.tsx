import { ComposerMenu, MenuHandle, Suggestions } from "./ComposerMenu";
import { CopyLink, selectValue } from "./Clipboard";
import React from "@rbxts/react";
import { emailError, emailValue, jsonString } from "./EmailValidity";
import {
  FormResult,
  HintGroup,
  Region,
  Rule,
  label,
  colors,
  Decor,
} from "./Selection";
import { AnchoredSurface } from "./AnchoredSurface";
import { DisplayButton } from "./Responsive";

type Plan =
  | "plain"
  | "password"
  | "clear"
  | "counter"
  | "fieldset"
  | "tips"
  | "search"
  | "composer"
  | "copy"
  | "login"
  | "validity"
  | "email"
  | "emailForm"
  | "messageForm"
  | "registration"
  | "code"
  | "profileForm"
  | "format";
interface ControlledField {
  text: string;
  change: (text: string) => void;
  blur: (box: TextBox) => void;
}
export function useRegistration(roles: string[], newsletters: string[]) {
  const [role, choose] = React.useState<number>();
  const [checked, check] = React.useState(false);
  const picker = React.useRef<{ open?: () => void }>({}).current;
  return {
    role,
    choose,
    checked,
    picker,
    toggle: () => check((old) => !old),
    values: [
      role === undefined ? "" : roles[role],
      newsletters[checked ? 1 : 0],
    ],
  };
}
interface Registration {
  picker: { open?: () => void };
  toggle: () => void;
  values: string[];
}
const Owner = React.createContext<{
  registration?: Registration;
  result?: { value: string; message: string };
  controlled?: ControlledField;
  password: boolean;
  composer: boolean;
  send: () => void;
  attach: () => void;
  dismiss?: () => void;
  menu: MenuHandle;
  copy: () => void;
  boxes: Map<number, TextBox>;
  focus: (index: number, on: boolean) => void;
  change: (box: TextBox) => void;
  grow: (extra: number) => void;
  counter: React.Binding<string>;
  toggle: (mask: number) => void;
  retainFocus?: boolean;
  submit: (text: string) => void;
}>(undefined!);

export function useFieldFocus() {
  return React.useContext(Owner).focus;
}
// Match the single-address HTML email control. Empty input is valid in
// the optional examples. The error slot is mounted only after submission.
function validEmail(text: string) {
  if (text === "") return true;
  const [localPart, domain] = text.match(
    "^([%w.!#$%%&'*+/=?^_`{|}~%-]+)@([%w.%-]+)$",
  );
  if (!localPart || !domain) return false;
  for (const label of (domain as string).split(".")) {
    if (
      label.size() === 0 ||
      label.size() > 63 ||
      label.sub(1, 1) === "-" ||
      label.sub(-1) === "-"
    )
      return false;
  }
  return true;
}

export function PopoverScope({
  button,
  surface,
  margin,
  gap,
  autoFocus,
  render,
}: {
  button: Rule;
  surface: Rule;
  margin: number;
  gap: number;
  autoFocus: boolean;
  render: (i: number) => React.ReactNode;
}) {
  const [anchor, open] = React.useState<TextButton>();
  const dismiss = React.useCallback(() => open(undefined), []);
  const height = surface.size.Y.Offset;
  return (
    <>
      <DisplayButton s={button} onActivate={(node) => open(node)} />
      {anchor && (
        <AnchoredSurface
          name="CossOverlay"
          anchor={anchor}
          align="center"
          gap={gap}
          margin={margin}
          surface={surface}
          height={height}
          dismiss={dismiss}
        >
          <FieldScope
            plan="plain"
            initialFocus={autoFocus ? 0 : undefined}
            height={height}
            dismiss={dismiss}
            render={render}
          />
        </AnchoredSurface>
      )}
    </>
  );
}

export function FieldScope({
  width,
  order,
  height,
  initialFocus,
  tests,
  feedback,
  render,
  plan,
  limit,
  remaining,
  delay,
  maxWidth,
  invalidHeight,
  expandedHeight,
  prefix,
  attachment,
  controlled,
  dismiss,
  menus,
  validity,
  registration,
  form,
}: {
  dismiss?: () => void;
  menus?: Suggestions[];
  validity?: { messages: Record<string, string>; heights: number[] };
  registration?: Registration;
  form?: { delay: number; parts: string[]; heights: number[] };
  controlled?: ControlledField;
  width?: UDim;
  order?: number;
  height: number;
  initialFocus?: number;
  tests?: (string | number)[];
  feedback?: (bits: number, score: number) => React.ReactNode;
  plan: Plan;
  limit?: number;
  remaining?: boolean;
  delay?: number;
  invalidHeight?: number;
  expandedHeight?: number;
  prefix?: string;
  attachment?: string;
  maxWidth?: number;
  render: (state: number, variant: number) => React.ReactNode;
}) {
  const boxes = React.useRef(new Map<number, TextBox>()).current;
  const menu = React.useRef<MenuHandle>({}).current;
  const [active, setActive] = React.useState(0);
  const [extra, grow] = React.useState(0);
  React.useEffect(() => {
    if (initialFocus !== undefined && initialFocus >= 0)
      boxes.get(initialFocus)?.CaptureFocus();
  }, [initialFocus, boxes]);
  const [variant, setVariant] = React.useState(0);
  const [counter, update] = React.useBinding(
    plan === "composer"
      ? ""
      : remaining
        ? tostring(limit)
        : "0/" + tostring(limit),
  );
  function focus(index: number, on: boolean) {
    setActive((prev) => (on ? index + 1 : prev === index + 1 ? 0 : prev));
  }
  const timer = React.useRef<thread>();
  function cancel() {
    if (timer.current) {
      task.cancel(timer.current);
      timer.current = undefined;
    }
  }
  React.useEffect(() => cancel, []);
  const write = React.useContext(CopyLink);
  function copy() {
    const box = boxes.get(0);
    if (!box || box.Text === "") return;
    cancel();
    const code = plan === "code";
    if (!write?.(box.Text)) {
      setVariant(code ? 1 : 0);
      selectValue(box);
      return;
    }
    setVariant(code ? 2 : 1);
    timer.current = task.delay(delay!, () => {
      timer.current = undefined;
      setVariant(code && box.Text !== "" ? 1 : 0);
    });
  }
  function toggle(mask: number) {
    setVariant((old) => bit32.bxor(old, mask));
  }
  function send() {
    const box = boxes.get(0);
    if (!box || !box.Text.find("%S")[0]) return;
    update(prefix! + (menu.plain?.(box.Text) ?? box.Text));
    box.Text = "";
    setVariant(0);
  }
  function attach() {
    update(attachment!);
  }
  const report = React.useContext(FormResult);
  function submitForm() {
    if (!form || timer.current) return;
    const first = boxes.get(0)!;
    if (registration) {
      const name = first.Text;
      const email = emailValue(boxes.get(1)!.Text);
      const errors =
        (name === "" ? 1 : 0) + (email !== "" && validEmail(email) ? 0 : 2);
      if (errors !== 0) {
        setVariant(errors);
        boxes.get(errors % 2 === 1 ? 0 : 1)?.CaptureFocus();
        return;
      }
      // FormData captures the submitted values before the async request.
      const values = [name, email, ...registration.values];
      setVariant(form.heights.size() - 1);
      timer.current = task.delay(form.delay, () => {
        timer.current = undefined;
        setVariant(0);
        report(form.parts.map((part, i) => part + (values[i] ?? "")).join(""));
      });
      return;
    }
    const profile = plan === "profileForm";
    // Base UI retains server errors until the corresponding field changes.
    if (profile && variant !== 0) {
      boxes.get(variant % 2 === 1 ? 0 : 1)?.CaptureFocus();
      return;
    }
    const [trimmed] = first.Text.gsub("^%s*(.-)%s*$", "%1");
    const email = plan === "emailForm";
    const name = email ? trimmed : first.Text;
    if (!profile && (name === "" || (email && !validEmail(name)))) {
      setVariant(1);
      first.CaptureFocus();
      return;
    }
    const age = profile ? boxes.get(1)!.Text : "";
    let errors = 0;
    if (profile) {
      if (name === "") errors += 1;
      const n = age.find("%S")[0] === undefined ? 0 : tonumber(age);
      if (n === undefined || n !== n || math.abs(n) === math.huge) errors += 4;
      else if (n <= 0) errors += 2;
    }
    setVariant(form.heights.size() - 1);
    timer.current = task.delay(form.delay, () => {
      timer.current = undefined;
      setVariant(errors);
      if (errors > 0) boxes.get(errors % 2 === 1 ? 0 : 1)?.CaptureFocus();
      else
        report(
          form.parts[0] +
            name +
            form.parts[1] +
            (profile ? age + form.parts[2] : ""),
        );
    });
  }
  const [result, publish] = React.useState<{
    value: string;
    message: string;
  }>();
  const edited = React.useRef(false);
  function validate(text: string, commit: boolean) {
    if (!validity) return;
    const value = emailValue(text);
    const message =
      (!edited.current && value === "") || (!commit && value !== "")
        ? ""
        : emailError(value, validity.messages);
    // The captured state following an error includes transitionStatus.
    setVariant(message !== "" ? (value === "" ? 3 : 2) : variant >= 2 ? 4 : 1);
    publish({ value, message });
  }
  function submit(text: string) {
    if (plan === "login") {
      const email = boxes.get(0);
      if (!email) return;
      const invalid = !validEmail(emailValue(email.Text));
      edited.current = true;
      setVariant(invalid ? 1 : 0);
      if (invalid)
        task.defer(() => {
          if (email.Parent) selectValue(email);
        });
      return;
    }
    if (validity) validate(text, true);
    if (form) submitForm();
    if (plan === "composer") send();
    if (plan === "email") setVariant(validEmail(text) ? 0 : 1);
  }
  const [bits, setBits] = React.useState(0);
  function change(box: TextBox) {
    if (plan === "login") {
      if (edited.current && box === boxes.get(0))
        setVariant(validEmail(emailValue(box.Text)) ? 0 : 1);
      return;
    }
    if (validity) {
      if (box.Text !== "") edited.current = true;
      if (result && result.message !== "") validate(box.Text, false);
      return;
    }
    if (plan === "code") {
      const empty = box.Text === "";
      const nextVariant = variant >= 2 ? (empty ? 3 : 2) : empty ? 0 : 1;
      if (nextVariant !== variant) setVariant(nextVariant);
      return;
    }
    if (form && !timer.current && variant !== 0) {
      if (registration) {
        if (
          box === boxes.get(0)
            ? box.Text !== ""
            : emailValue(box.Text) !== "" && validEmail(emailValue(box.Text))
        )
          setVariant(bit32.band(variant, box === boxes.get(0) ? 2 : 1));
      } else if (plan === "profileForm") {
        const nameError = variant % 2;
        setVariant(box === boxes.get(0) ? variant - nameError : nameError);
      } else if (plan === "messageForm") {
        if (box.Text !== "") setVariant(0);
      } else {
        const [value] = box.Text.gsub("^%s*(.-)%s*$", "%1");
        if (value !== "" && validEmail(value)) setVariant(0);
      }
    }
    if (tests) {
      let length = 0;
      // JavaScript string length counts UTF-16 code units.
      for (const [, code] of utf8.codes(box.Text))
        length += code > 0xffff ? 2 : 1;
      let flags = 0;
      tests.forEach((test, index) => {
        if (
          typeIs(test, "number")
            ? length >= test
            : box.Text.find(test)[0] !== undefined
        )
          flags += 2 ** index;
      });
      if (flags !== bits) setBits(flags);
      return;
    }
    if (plan === "composer") {
      // Roblox inserts a newline into a multiline box before InputBegan.
      // CursorPosition is a 1-based byte offset just after that insertion.
      const keys = game.GetService("UserInputService");
      const inserted = box.CursorPosition - 1;
      if (
        inserted > 0 &&
        box.Text.sub(inserted, inserted) === "\n" &&
        (keys.IsKeyDown(Enum.KeyCode.Return) ||
          keys.IsKeyDown(Enum.KeyCode.KeypadEnter))
      ) {
        const shift =
          keys.IsKeyDown(Enum.KeyCode.LeftShift) ||
          keys.IsKeyDown(Enum.KeyCode.RightShift);
        if (menu.choose?.(shift)) return;
        if (!shift) {
          const draft =
            box.Text.sub(1, inserted - 1) + box.Text.sub(inserted + 1);
          if (draft.find("%S")[0]) {
            update(prefix! + (menu.plain?.(draft) ?? draft));
            box.Text = "";
            setVariant(0);
          } else box.Text = draft;
          return;
        }
      }
      const draftVariant = !box.Text.find("%S")[0]
        ? 0
        : box.Text.find("\n")[0]
          ? 2
          : 1;
      if (draftVariant !== variant) setVariant(draftVariant);
      return;
    }
    if (plan === "email" && variant === 1 && validEmail(box.Text))
      setVariant(0);
    if (plan === "search") {
      cancel();
      if (box.Text === "") setVariant(0);
      else {
        if (variant !== 1) setVariant(1);
        timer.current = task.delay(delay!, () => {
          timer.current = undefined;
          setVariant(0);
        });
      }
    }
    if (plan === "clear") {
      const nextVariant = box.Text === "" ? 1 : 0;
      if (nextVariant !== variant) setVariant(nextVariant);
    }
    if (limit === undefined) return;
    // HTML maxlength and the upstream JS counters both count UTF-16 units.
    let length = 0;
    for (const [byte, code] of utf8.codes(box.Text)) {
      const units = code > 0xffff ? 2 : 1;
      if (length + units > limit) {
        box.Text = box.Text.sub(1, byte - 1);
        break;
      }
      length += units;
    }
    if (plan !== "counter") return;
    const value = tostring(remaining ? limit - length : length);
    update(remaining ? value : value + "/" + tostring(limit));
    const nextVariant = remaining
      ? tostring(limit).size() - value.size()
      : value.size() - 1;
    if (nextVariant !== variant) setVariant(nextVariant);
  }
  return (
    <frame
      BackgroundTransparency={1}
      LayoutOrder={order}
      Size={
        new UDim2(
          width ?? new UDim(1, 0),
          new UDim(
            0,
            extra +
              (validity
                ? validity.heights[variant]
                : form
                  ? form.heights[variant]
                  : variant === 2 && expandedHeight !== undefined
                    ? expandedHeight
                    : variant === 1
                      ? (invalidHeight ?? height)
                      : height),
          ),
        )
      }
    >
      {maxWidth !== undefined && (
        <uisizeconstraint MaxSize={new Vector2(maxWidth, math.huge)} />
      )}
      <Owner.Provider
        value={{
          controlled,
          registration,
          result,
          password: plan === "password",
          composer: plan === "composer",
          send,
          attach,
          dismiss,
          menu,
          copy,
          boxes,
          focus,
          change,
          grow,
          counter,
          toggle,
          retainFocus: validity !== undefined,
          submit,
        }}
      >
        {plan === "tips" || plan === "password" || plan === "code" ? (
          <HintGroup>{render(active, variant)}</HintGroup>
        ) : (
          render(active, variant)
        )}
      </Owner.Provider>
      {menus && <ComposerMenu boxes={boxes} handle={menu} menus={menus} />}
      {feedback?.(
        bits,
        tests?.filter((_, index) => bit32.btest(bits, 2 ** index)).size() ?? 0,
      )}
    </frame>
  );
}

export function ValidityOutput({
  s,
  panel,
  pre,
  height,
  error: errorRule,
}: {
  s: Rule;
  panel: Rule;
  pre: Rule;
  height: number;
  error?: Rule;
}) {
  const { result, grow } = React.useContext(Owner);
  const [extra, resize] = React.useBinding(0);
  React.useLayoutEffect(() => {
    if (!errorRule) {
      grow(0);
      resize(0);
    }
  }, [errorRule]);
  const [text] = pre.text.gsub("{(%a+)}", (key) =>
    jsonString(
      key === "value" ? (result?.value ?? "") : (result?.message ?? ""),
    ),
  );
  return (
    <frame BackgroundTransparency={1} Position={s.pos} Size={s.size}>
      {errorRule && (
        <textlabel
          {...label(errorRule)}
          BackgroundTransparency={1}
          Text={result?.message ?? ""}
          TextXAlignment={Enum.TextXAlignment.Left}
          TextWrapped
          AutomaticSize={Enum.AutomaticSize.Y}
          Size={errorRule.size}
          Position={errorRule.pos}
          LineHeight={errorRule.size.Y.Offset / errorRule.px}
          Change={{
            AbsoluteSize: (n) => {
              const delta = math.max(
                0,
                n.AbsoluteSize.Y - errorRule.size.Y.Offset,
              );
              grow(delta);
              resize(delta);
            },
          }}
        />
      )}
      <frame
        {...colors(panel)}
        Position={extra.map((y) => panel.pos.add(UDim2.fromOffset(0, y)))}
        Size={panel.size}
      >
        <Decor s={panel} />
        <scrollingframe
          key="pre"
          BackgroundTransparency={1}
          BorderSizePixel={0}
          Size={pre.size}
          Position={pre.pos}
          CanvasSize={UDim2.fromOffset(0, height)}
          AutomaticCanvasSize={Enum.AutomaticSize.X}
          ScrollBarThickness={0}
        >
          <textlabel
            {...label(pre)}
            Text={text}
            BackgroundTransparency={1}
            TextXAlignment={Enum.TextXAlignment.Left}
            LineHeight={height / (text.split("\n").size() * pre.px)}
            Size={UDim2.fromOffset(0, height)}
            AutomaticSize={Enum.AutomaticSize.X}
          />
        </scrollingframe>
      </frame>
    </frame>
  );
}

// Static field help uses Chromium's width thresholds and line boxes. Only
// cross a React state boundary when the actual line breaks change.
export function FieldCopy({ s, name }: { s: Rule; name: string }) {
  const { grow } = React.useContext(Owner);
  const layouts = s.wraps!;
  const ref = React.useRef<Frame>();
  const [index, setIndex] = React.useState(layouts.size() - 1);
  const lineHeight = s.size.Y.Offset;
  function reflow(box: Frame) {
    const width = box.AbsoluteSize.X;
    if (width <= 0) return;
    let i = layouts.size() - 1;
    while (i > 0 && layouts[i][0] > width) i--;
    if (i !== index) setIndex(i);
    grow(layouts[i][1] - lineHeight);
  }
  React.useLayoutEffect(() => {
    if (ref.current) reflow(ref.current);
  }, [layouts]);
  const [, height, copy] = layouts[index];
  return (
    <frame
      key={name}
      ref={ref}
      BackgroundTransparency={1}
      Position={s.pos}
      Size={new UDim2(s.size.X, new UDim(0, height))}
      Change={{ AbsoluteSize: reflow }}
    >
      {copy.split("\n").map((line, i) => (
        <textlabel
          key={i}
          {...label(s)}
          BackgroundTransparency={1}
          TextXAlignment={Enum.TextXAlignment.Left}
          Text={line}
          Size={new UDim2(1, 0, 0, lineHeight)}
          Position={UDim2.fromOffset(0, i * lineHeight)}
        />
      ))}
    </frame>
  );
}
export function FieldCounter({ s, name }: { s: Rule; name: string }) {
  const owner = React.useContext(Owner);
  return (
    <textlabel
      key={name}
      {...label(s)}
      BackgroundTransparency={1}
      Size={s.size}
      Position={s.pos}
      Text={owner.counter}
      TextXAlignment={
        owner.composer ? Enum.TextXAlignment.Left : Enum.TextXAlignment.Center
      }
      TextWrapped={owner.composer}
    />
  );
}
export function FieldAction({
  s,
  action,
  children,
}: React.PropsWithChildren<{
  s: Rule;
  action:
    | "send"
    | "submit"
    | "close"
    | "attach"
    | "newsletter"
    | "role"
    | "trigger0"
    | "trigger1"
    | "copy"
    | "button"
    | "disabled"
    | "clear"
    | "reveal"
    | "toggle0"
    | "toggle1";
}>) {
  const owner = React.useContext(Owner);
  function clear() {
    const box = owner.boxes.get(0);
    if (box) {
      box.Text = "";
      box.CaptureFocus();
    }
  }
  return (
    <DisplayButton
      s={s}
      disabled={action === "disabled"}
      onActivate={
        action === "newsletter"
          ? owner.registration!.toggle
          : action === "role"
            ? () => owner.registration!.picker.open?.()
            : action === "close"
              ? owner.dismiss
              : action === "trigger0" || action === "trigger1"
                ? () => owner.menu.insert?.(action === "trigger0" ? 0 : 1)
                : action === "submit"
                  ? () => owner.submit("")
                  : action === "send"
                    ? owner.send
                    : action === "attach"
                      ? owner.attach
                      : action === "copy"
                        ? owner.copy
                        : action === "clear"
                          ? clear
                          : action === "reveal" ||
                              action === "toggle0" ||
                              action === "toggle1"
                            ? () => owner.toggle(action === "toggle1" ? 2 : 1)
                            : undefined
      }
    >
      {children}
    </DisplayButton>
  );
}

type Props = { s: Rule; name: string; index: number };
export function FieldLabel({
  s,
  name,
  index,
  children,
}: React.PropsWithChildren<Props>) {
  const owner = React.useContext(Owner);
  return (
    <Region s={s} name={name}>
      {children}
      <textbutton
        key="Focus"
        BackgroundTransparency={1}
        Text=""
        Size={UDim2.fromScale(1, 1)}
        Event={{
          Activated: () => {
            const box = owner.boxes.get(index);
            if (box?.Interactable) box.CaptureFocus();
          },
        }}
      />
    </Region>
  );
}

// Keep text and cursor ownership in TextBox. Focus and digit width select a new
// compiled view. The hint has independent alpha, which PlaceholderColor3 lacks.
export function Editor({ s, name, index }: Props) {
  const e = s.editor!;
  const {
    boxes,
    focus,
    change,
    grow,
    submit,
    retainFocus,
    controlled,
    password,
  } = React.useContext(Owner);
  const box = React.useCallback(
    (node: TextBox | undefined) => {
      if (node) boxes.set(index, node);
      else boxes.delete(index);
    },
    [boxes, index],
  );
  const [empty, setEmpty] = React.useBinding(e.value === "");
  const [mask, setMask] = React.useBinding("");
  const text = {
    FontFace: s.font,
    TextSize: s.px,
    TextXAlignment: s.alignRight
      ? Enum.TextXAlignment.Right
      : Enum.TextXAlignment.Left,
    TextYAlignment: e.multi
      ? Enum.TextYAlignment.Top
      : Enum.TextYAlignment.Center,
    TextWrapped: e.multi,
    BackgroundTransparency: 1,
    Size: UDim2.fromScale(1, 1),
  };
  const auto = e.multi && s.minHeight !== undefined;
  const minimum = (s.minHeight ?? 0) - e.top - e.bottom;
  const shift =
    (e.multi ? math.round((e.line - s.px) / 2) : 0) + (s.textShift ?? -1);
  // Roblox caps AutomaticSize at the parent's height. Give the measuring
  // frame room for at most one line per byte. The actual textbox and its
  // hit target size themselves to the wrapped text inside the clipped field.
  const [length, updateLength] = React.useBinding(e.value.size());
  const input = (
    <textbox
      key="Editor"
      ref={box}
      {...text}
      AutomaticSize={auto ? Enum.AutomaticSize.Y : Enum.AutomaticSize.None}
      Size={auto ? new UDim2(1, 0, 0, minimum) : text.Size}
      LineHeight={auto ? e.line / s.px : 1}
      Text={controlled?.text ?? e.value}
      TextColor3={s.base.fg}
      TextTransparency={e.masked ? 1 : s.base.ft}
      MultiLine={e.multi}
      ClearTextOnFocus={false}
      Interactable={!e.disabled}
      TextEditable={!e.readOnly && !e.disabled}
      Event={{
        Focused: () => focus(index, true),
        FocusLost: (node, enter) => {
          controlled?.blur(node);
          focus(index, false);
          if (enter && !e.multi) {
            submit(node.Text);
            if (retainFocus)
              task.defer(() => {
                if (
                  node.Parent &&
                  !game.GetService("UserInputService").GetFocusedTextBox()
                )
                  node.CaptureFocus();
              });
          }
        },
      }}
      Change={{
        // TextBounds omits the final line's leading. Use the CSS line box
        // for the full draft, including an empty line after a trailing LF.
        TextBounds: auto
          ? (b) => grow(math.max(0, b.TextBounds.Y + e.line - s.px - minimum))
          : undefined,
        Text: (b) => {
          if (controlled) controlled.change(b.Text);
          else change(b);
          if (auto) updateLength(b.Text.size());
          setEmpty(b.Text === "");
          if (e.masked || password)
            setMask(string.rep(utf8.char(0x2022), utf8.len(b.Text)[0] || 0));
        },
      }}
    />
  );
  return (
    <frame
      key={name}
      Position={s.pos.add(UDim2.fromOffset(e.left, e.top + shift))}
      Size={s.size.sub(UDim2.fromOffset(e.left + e.right, e.top + e.bottom))}
      BackgroundTransparency={1}
      ClipsDescendants
    >
      {auto ? (
        <frame
          key="Measure"
          BackgroundTransparency={1}
          Size={length.map(
            (n) => new UDim2(1, 0, 0, math.max(minimum, (n + 1) * e.line)),
          )}
        >
          {input}
        </frame>
      ) : (
        input
      )}
      {e.masked && (
        <textlabel
          key="Mask"
          {...text}
          Text={mask}
          TextColor3={s.base.fg}
          TextTransparency={s.base.ft}
        />
      )}
      <textlabel
        key="Placeholder"
        {...text}
        Text={e.placeholder}
        TextColor3={e.hint}
        TextTransparency={e.fade}
        Visible={empty}
      />
    </frame>
  );
}
