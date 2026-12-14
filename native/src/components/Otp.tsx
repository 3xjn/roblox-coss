import React from "@rbxts/react";
import { colors, label, Decor, Region, Rule } from "./Selection";
import { full } from "./shared";

interface Spec {
  length: number;
  mask: boolean;
  reject: string;
  expected?: string;
  pulse?: number;
  focus: Rule;
  invalid?: Rule;
  order?: number;
  render: (state: number) => React.ReactNode;
}
const Owner = React.createContext<{
  value: string;
  active: number;
  mask: boolean;
  focused: Rule;
  caret: NonNullable<Rule["caret"]>;
  choose: (index: number) => void;
}>(undefined!);

// One native editor handles keyboard, paste and mobile input. The visible
// slots are regular compiled Coss boxes and never hold the unmasked code.
export function OtpScope({
  length,
  mask,
  reject,
  expected,
  pulse,
  focus,
  invalid,
  order,
  render,
}: Spec) {
  const box = React.useRef<TextBox>();
  const [value, setValue] = React.useState("");
  const [active, setActive] = React.useState(-1);
  const [pulsing, setError] = React.useState(false);
  const pending = React.useRef<thread>();
  const cursor = React.useRef(0);
  const current = React.useRef("");
  const cleanup = () => {
    if (pending.current !== undefined) {
      task.cancel(pending.current);
      pending.current = undefined;
    }
  };
  React.useEffect(() => cleanup, []);
  function position(n: TextBox, index: number) {
    const size = current.current.size();
    const at = math.clamp(index, 0, math.min(length - 1, size));
    cursor.current = at;
    if (n.IsFocused()) {
      n.CursorPosition = at + 1;
      n.SelectionStart = at < size ? at + 2 : -1;
      setActive(at);
    }
  }
  function choose(index: number) {
    const n = box.current;
    if (!n) return;
    cursor.current = index;
    if (!n.IsFocused()) n.CaptureFocus();
    position(n, index);
  }
  function change(n: TextBox) {
    const raw = n.Text;
    const old = current.current;
    if (raw === old) return;
    const [clean, removed] = raw.gsub(reject, "");
    const at = cursor.current;
    const input = clean.size() - old.size();
    let updated = clean.sub(1, length);
    let target = at + input;
    if (input >= 0) {
      // The selected occupied slot is replaced. New characters advance into
      // the next available slot, clamped to the final digit.
      target += at < old.size() ? 1 : 0;
    } else if (removed > 0) {
      updated = old;
      target = at;
    }
    if (pulse !== undefined) {
      cleanup();
      setError(removed > 0);
      if (removed > 0)
        pending.current = task.delay(pulse, () => {
          pending.current = undefined;
          setError(false);
        });
    }
    current.current = updated;
    if (n.Text !== updated) n.Text = updated;
    setValue(updated);
    position(n, target);
  }
  React.useEffect(() => {
    if (active < 0) return;
    const connection = game
      .GetService("UserInputService")
      .InputBegan.Connect((input) => {
        const n = box.current;
        if (!n?.IsFocused()) return;
        const key = input.KeyCode;
        const at = cursor.current;
        if (
          key === Enum.KeyCode.Left ||
          key === Enum.KeyCode.Right ||
          key === Enum.KeyCode.Home ||
          key === Enum.KeyCode.End
        ) {
          const dest =
            key === Enum.KeyCode.Left
              ? at - 1
              : key === Enum.KeyCode.Right
                ? at + 1
                : key === Enum.KeyCode.Home
                  ? 0
                  : length;
          task.defer(() => {
            if (n.IsFocused()) position(n, dest);
          });
        }
      });
    return () => connection.Disconnect();
  }, [active >= 0, length]);
  const state =
    expected !== undefined && value.size() === length
      ? value === expected
        ? 2
        : 1
      : 0;
  return (
    <frame
      BackgroundTransparency={1}
      AutomaticSize={Enum.AutomaticSize.Y}
      LayoutOrder={order}
      Size={new UDim2(1, 0, 0, 0)}
    >
      <Owner.Provider
        value={{
          value,
          active,
          mask,
          caret: focus.caret!,
          focused: state === 1 || pulsing ? invalid! : focus,
          choose,
        }}
      >
        {render(state)}
      </Owner.Provider>
      <textbox
        key="Digits"
        ref={box}
        Text=""
        Size={UDim2.fromOffset(1, 1)}
        BackgroundTransparency={1}
        TextTransparency={1}
        ClearTextOnFocus={false}
        Event={{
          Focused: (n) => position(n, cursor.current),
          FocusLost: () => setActive(-1),
        }}
        Change={{ Text: change }}
      />
    </frame>
  );
}
export function OtpLabel({ s, name }: { s: Rule; name: string }) {
  const { choose } = React.useContext(Owner);
  return (
    <Region s={s} name={name}>
      <textbutton
        key="Focus"
        Text=""
        Size={full}
        BackgroundTransparency={1}
        Event={{ Activated: () => choose(0) }}
      />
    </Region>
  );
}
// Only the active empty slot mounts a timer. Filled slots represent a
// selected digit, and the hidden native editor owns selection and input.
function Caret({ paint }: { paint: NonNullable<Rule["caret"]> }) {
  const [visible, show] = React.useBinding(true);
  React.useEffect(() => {
    const blink = task.spawn(() => {
      while (true) {
        task.wait(0.53);
        show(!visible.getValue());
      }
    });
    return () => task.cancel(blink);
  }, [visible]);
  return (
    <frame
      key="Caret"
      Visible={visible}
      AnchorPoint={new Vector2(0.5, 0.5)}
      Position={UDim2.fromScale(0.5, 0.5)}
      Size={UDim2.fromOffset(1, paint.height)}
      BackgroundColor3={paint.color}
      BackgroundTransparency={paint.fade}
      BorderSizePixel={0}
    />
  );
}

export function OtpCell({ s, index }: { s: Rule; index: number }) {
  const owner = React.useContext(Owner);
  const rule = owner.active === index ? owner.focused : s;
  const digit = owner.value.sub(index + 1, index + 1);
  const e = rule.editor!;
  return (
    <textbutton
      key={"Slot" + (index + 1)}
      {...colors(rule)}
      {...label(rule)}
      AutoButtonColor={false}
      Size={s.size}
      Position={s.pos}
      Text={digit === "" ? e.placeholder : owner.mask ? "•" : digit}
      TextTransparency={digit === "" ? e.fade : rule.base.ft}
      TextColor3={digit === "" ? e.hint : rule.base.fg}
      Event={{ Activated: () => owner.choose(index) }}
    >
      <Decor s={rule} />
      {owner.active === index && digit === "" && (
        <Caret key="Caret" paint={owner.caret} />
      )}
    </textbutton>
  );
}
