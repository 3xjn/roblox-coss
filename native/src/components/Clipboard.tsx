import React from "@rbxts/react";
import { Context, Edges } from "./shared";

// A host can opt in to confirming an actual clipboard write. Player falls
// back to a selected, read-only text field without claiming it reached the clipboard.
export const CopyLink = React.createContext<
  ((value: string) => boolean) | undefined
>(undefined);

export function selectValue(box: TextBox) {
  box.CaptureFocus();
  box.CursorPosition = box.Text.size() + 1;
  box.SelectionStart = 1;
}

export function ManualCopy({
  value,
  close,
}: {
  value: string;
  close: () => void;
}) {
  const input = React.useRef<TextBox>();
  const t = React.useContext(Context);
  const s = t.inputFocused;
  const pad = new UDim(0, t.input.x + s.stroke.Thickness);
  React.useEffect(() => selectValue(input.current!), []);
  return (
    <textbox
      ref={input}
      {...s.surface}
      {...t.input.label}
      Text={value}
      Size={UDim2.fromOffset(0, s.height)}
      AutomaticSize={Enum.AutomaticSize.X}
      ClearTextOnFocus={false}
      TextEditable={false}
      Event={{ FocusLost: close }}
    >
      <Edges style={s} />
      <uipadding PaddingLeft={pad} PaddingRight={pad} />
    </textbox>
  );
}
