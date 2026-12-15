import { ComposerMenu, MenuHandle, Suggestions } from "./ComposerMenu";
import { CopyLink, selectValue } from "./Clipboard";
import React from "@rbxts/react";
import { FormResult, HintGroup, Region, Rule, label } from "./Selection";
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
  | "email"
  | "emailForm"
  | "messageForm"
  | "profileForm"
  | "format";
interface ControlledField {
  text: string;
  change: (text: string) => void;
  blur: (box: TextBox) => void;
}
const Owner = React.createContext<{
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
  form,
}: {
  dismiss?: () => void;
  menus?: Suggestions[];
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
    if (!write?.(box.Text)) {
      setVariant(0);
      selectValue(box);
      return;
    }
    setVariant(1);
    timer.current = task.delay(delay!, () => {
      timer.current = undefined;
      setVariant(0);
    });
  }
  function toggle(mask: number) {
    setVariant((old) => bit32.bxor(old, mask));
  }
  function send() {
    const box = boxes.get(0);
    if (!box || !box.Text.find("%S")[0]) return;
    update(prefix! + box.Text);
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
  function submit(text: string) {
    if (form) submitForm();
    if (plan === "composer") send();
    if (plan === "email") setVariant(validEmail(text) ? 0 : 1);
  }
  const [bits, setBits] = React.useState(0);
  function change(box: TextBox) {
    if (form && !timer.current && variant !== 0) {
      if (plan === "profileForm") {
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
          keys.IsKeyDown(Enum.KeyCode.KeypadEnter)) &&
        !keys.IsKeyDown(Enum.KeyCode.LeftShift) &&
        !keys.IsKeyDown(Enum.KeyCode.RightShift)
      ) {
        if (menu.choose?.()) return;
        const draft =
          box.Text.sub(1, inserted - 1) + box.Text.sub(inserted + 1);
        if (draft.find("%S")[0]) {
          update(prefix! + draft);
          box.Text = "";
          setVariant(0);
        } else box.Text = draft;
        return;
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
              (form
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
          submit,
        }}
      >
        {plan === "tips" || plan === "password" ? (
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
        action === "close"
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
  const { boxes, focus, change, grow, submit, controlled, password } =
    React.useContext(Owner);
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
          if (enter && !e.multi) submit(node.Text);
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
