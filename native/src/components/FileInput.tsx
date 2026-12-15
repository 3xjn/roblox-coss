import React from "@rbxts/react";
import { Rule, Decor, Region, colors, label } from "./Selection";

// A Player experience cannot present Chromium's local file chooser.
// Hosts with a picker pass the selected display name, never a filesystem path.
export const FilePicker = React.createContext<
  ((select: (name: string) => void) => void) | undefined
>(undefined);
export function FileInput({
  order,
  base,
  button,
  value,
}: {
  order?: number;
  base: Rule;
  button: Rule;
  value: Rule;
}) {
  const pick = React.useContext(FilePicker);
  const [name, setFilename] = React.useState(value.text);
  return (
    <textbutton
      key="FileInput"
      LayoutOrder={order}
      Text=""
      AutoButtonColor={false}
      Interactable={pick !== undefined}
      Size={base.size}
      {...colors(base)}
      Event={{ Activated: () => pick?.(setFilename) }}
    >
      <Decor s={base} />
      <Region name="Choose" s={button} />
      <textlabel
        key="Filename"
        {...colors(value)}
        {...label(value)}
        Text={name}
        TextTruncate={Enum.TextTruncate.AtEnd}
        TextXAlignment={Enum.TextXAlignment.Left}
        Size={value.size}
        Position={value.pos}
      />
    </textbutton>
  );
}
