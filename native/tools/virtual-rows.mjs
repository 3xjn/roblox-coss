// Runs in Chromium before the virtual list is reduced to one native template.
export const wrappedRows = (nodes, base) =>
  nodes.flatMap((node, index) => {
    const box = node.getBoundingClientRect();
    if (box.height === base) return [];
    const label = node.lastElementChild;
    const text = label.firstChild;
    if (
      box.height < base ||
      label.childNodes.length !== 1 ||
      text.nodeType !== 3
    )
      throw Error("Unexpected virtual option geometry");
    const range = document.createRange();
    const lines = [];
    for (let i = 0; i < text.length; i++) {
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0) continue;
      if (lines.at(-1)?.top !== rect.top)
        lines.push({ top: rect.top, text: "" });
      lines.at(-1).text += text.data[i];
    }
    if (lines.length < 2)
      throw Error("Virtual row height changed without wrapping");
    return [
      {
        index,
        height: box.height,
        lines: lines.map((l) => l.text.trim()),
      },
    ];
  });
