import React from "@rbxts/react";
import { createPortal } from "@rbxts/react-roblox";
import { ComposerDocument } from "./ComposerDocument";
import { Rule, Region, Decor, colors } from "./Selection";

export interface Chip {
  surface: Rule;
  label: Rule;
  icon?: Rule;
}

const textService = game.GetService("TextService");
const space = utf8.char(0xa0);
const unconstrained = new Vector2(1000000, 1000000);

function measure(box: TextBox, text: string, bounds = unconstrained) {
  const font =
    box.Font === Enum.Font.Unknown ? Enum.Font.BuilderSans : box.Font;
  return textService.GetTextSize(text, box.TextSize, font, bounds);
}

// Native selection, caret and wrapping use the same label as the chip.
// Reserve its CSS insets with nonbreaking spaces inside the atomic span.
export function chipText(box: TextBox, { surface, label }: Chip) {
  const advance = math.max(
    1,
    (measure(box, "M" + string.rep(space, 32) + "M").X - measure(box, "MM").X) /
      32,
  );
  const left = label.pos.X.Offset;
  const right = surface.size.X.Offset - left - label.size.X.Offset;
  return (
    string.rep(space, math.round(left / advance)) +
    label.text.gsub(" ", space)[0] +
    string.rep(space, math.max(0, math.round(right / advance)))
  );
}

// TextBounds exposes only the longest line. For a wrapped token, locate
// its line start by measuring prefixes at UTF-8 character boundaries.
function placement(box: TextBox, prefix: string, token: string, chip: Chip) {
  const bounds = new Vector2(box.AbsoluteSize.X, unconstrained.Y);
  const extent = measure(box, prefix + token, bounds);
  const size = measure(box, token);
  const row = math.max(0, math.round(extent.Y / math.max(1, size.Y)) - 1);
  let x = 0;
  if (row === 0) {
    x = extent.X - size.X;
  } else if (!prefix.find("\n$")[0]) {
    let low = 1,
      high = prefix.size() + 1;
    while (low < high) {
      const mid = math.floor((low + high) / 2);
      const start = utf8.offset(prefix, 0, mid)!;
      const after = utf8.offset(prefix, 2, start) ?? prefix.size() + 1;
      if (measure(box, prefix.sub(1, after - 1), bounds).Y < extent.Y)
        low = after;
      else high = start;
    }
    x = measure(box, prefix.sub(low) + token).X - size.X;
  }
  const step = math.round(box.LineHeight * box.TextSize);
  const shift =
    math.round((step - box.TextSize) / 2) + (chip.label.textShift ?? -1);
  return {
    Position: UDim2.fromOffset(
      math.max(0, x),
      row * step + math.floor((step - chip.surface.size.Y.Offset) / 2) - shift,
    ),
    Size: UDim2.fromOffset(size.X, chip.surface.size.Y.Offset),
  };
}

export function chipLayer(
  box: TextBox,
  document: ComposerDocument,
  chips: Map<string, Chip>,
  render: (layer?: React.Element) => void,
) {
  let previous = "",
    width = 0;
  return () => {
    let last = 0;
    for (const span of document.tokens())
      last = math.max(last, span.finish - 1);
    const text = document.text().sub(1, last);
    // Ordinary typing beyond the last chip does not touch its instances.
    if (text === previous && width === box.AbsoluteSize.X) return;
    previous = text;
    width = box.AbsoluteSize.X;
    if (!last || !width) return render();
    const layers = document.tokens().map(({ start, finish, plain }, i) => {
      const chip = plain !== undefined ? chips.get(plain) : undefined;
      if (!chip) return <></>;
      const token = text.sub(start, finish - 1);
      return (
        <frame
          key={"Chip" + i}
          {...colors(chip.surface)}
          {...placement(box, text.sub(1, start - 1), token, chip)}
        >
          <Decor s={chip.surface} />
          {chip.icon && <Region name="Icon" s={chip.icon} />}
        </frame>
      );
    });
    render(createPortal(<>{layers}</>, box));
  };
}
