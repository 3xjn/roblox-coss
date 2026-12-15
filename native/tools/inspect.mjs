export function inspect(el) {
  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  function rgba(value) {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = value;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data];
  }
  function visit(node) {
    const c = getComputedStyle(node),
      px = (k) => parseFloat(c[k]) || 0;
    const children =
      node.localName === "svg"
        ? []
        : [...node.children].filter(
            (x) => getComputedStyle(x).display !== "none",
          );
    const rect = node.getBoundingClientRect();
    const slot = node.dataset.slot ?? node.localName;
    const style = {
      z: px("zIndex"),
      edge: ["Top", "Right", "Bottom", "Left"].map((k) =>
        rgba(c["border" + k + "Color"]),
      ),
      bg: rgba(c.backgroundColor),
      backgroundClip: c.backgroundClip,
      text: rgba(c.color),
      stroke: rgba(c.borderTopColor),
      border: px("borderTopWidth"),
      sides: ["Top", "Right", "Bottom", "Left"].map((x) =>
        px("border" + x + "Width"),
      ),
      radius: px("borderTopLeftRadius"),
      bottomRadius: px("borderBottomLeftRadius"),
      corners: ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((k) =>
        px("border" + k + "Radius"),
      ),
      x: px("paddingLeft"),
      y: px("paddingTop"),
      pb: px("paddingBottom"),
      pr: px("paddingRight"),
      weight: px("fontWeight"),
      ...(c.fontFamily.includes("monospace") ? { monospace: true } : {}),
      size: px("fontSize"),
      line: px("lineHeight"),
      textAlign: c.textAlign,
      height: rect.height,
      width: rect.width,
      minWidth: px("minWidth"),
      maxWidth: px("maxWidth"),
      gap: px("columnGap"),
      rowGap: px("rowGap"),
      align: c.alignItems,
      justify: c.justifyContent,
      display: c.display,
      direction: c.flexDirection,
      gridRows: node.computedStyleMap().get("grid-template-rows").toString(),
      durations: c.transitionDuration.split(",").map(parseFloat),
      delays: c.transitionDelay.split(",").map(parseFloat),
      curve: c.transitionTimingFunction,
      opacity: px("opacity"),
      rotation: px("rotate"),
      scale: px("scale") || 1,
      offset: px("marginLeft"),
      left: px("left"),
      right: px("right"),
      bottom: px("borderBottomWidth"),
    };
    const unsupported = [];
    if (slot === "drawer-bar") {
      const bar = getComputedStyle(node, "::before");
      style.handle = {
        width: parseFloat(bar.width),
        height: parseFloat(bar.height),
        bg: rgba(bar.backgroundColor),
        radius:
          parseFloat(bar.borderTopLeftRadius) ||
          Math.min(parseFloat(bar.width), parseFloat(bar.height)) / 2,
      };
    }
    if (slot === "separator")
      style.before = rgba(getComputedStyle(node, "::before").backgroundColor);
    if (slot === "composer-input" && node.isContentEditable) {
      style.editor = {
        placeholder: node.dataset.placeholder,
        value: "",
        readOnly: false,
        disabled: false,
        multi: true,
        hint: rgba(getComputedStyle(node, "::before").color),
      };
    }
    if (node.matches("input,textarea")) {
      style.editor = {
        placeholder: node.placeholder,
        value: node.value,
        readOnly: node.readOnly,
        disabled: node.disabled,
        multi: node.localName === "textarea",
        hint: rgba(getComputedStyle(node, "::placeholder").color),
      };
      if (c.fieldSizing === "content" && style.editor.multi)
        unsupported.push("content auto-growth");
      if (style.editor.multi && c.resize !== "none")
        unsupported.push("resize handle");
      if (node.readOnly) unsupported.push("read-only selection");
    }
    const rings = [
      ...c.boxShadow.matchAll(
        /(rgba?\([^)]+\)|color\([^)]+\)|oklab\([^)]+\)|oklch\([^)]+\)) 0px 0px 0px ([1-9][\d.]*)px/g,
      ),
    ];
    const ring = rings.at(-1);
    if (rings.length > 1) style.ringOffset = Number(rings.at(-2)[2]);
    if (ring) style.ring = { color: rgba(ring[1]), width: Number(ring[2]) };
    for (const pseudo of ["::before", "::after"]) {
      const ps = getComputedStyle(node, pseudo);
      if (
        !["none", "normal"].includes(ps.content) &&
        (ps.animationName !== "none" ||
          parseFloat(ps.borderLeftWidth) ||
          ps.backgroundColor !== "rgba(0, 0, 0, 0)")
      )
        unsupported.push(pseudo + " decoration");
    }
    if (c.textDecorationLine !== "none") {
      unsupported.push("text-decoration-line");
      if (c.textDecorationLine === "line-through")
        style.strikeColor = rgba(c.textDecorationColor);
    }
    if (node.matches("td [aria-hidden=true]:empty") && c.display === "flex") {
      const dot = getComputedStyle(node, "::before"),
        dash = getComputedStyle(node, "::after");
      if (dash.borderTopStyle === "dashed" && dot.borderTopStyle === "solid") {
        style.connector = {
          diameter: parseFloat(dot.width),
          border: parseFloat(dot.borderTopWidth),
          reverse: Number(dot.order) > Number(dash.order),
          length: parseFloat(dash.width),
          thickness: parseFloat(dash.borderTopWidth),
          dot: rgba(dot.borderTopColor),
          dash: rgba(dash.borderTopColor),
        };
      }
    }
    function measuredText(parts) {
      const range = document.createRange();
      let previous;
      const lines = [""];
      for (const part of parts) {
        let start = 0;
        for (const word of part.textContent.matchAll(/[^\s-]+-?|-+/g)) {
          range.setStart(part, word.index);
          range.setEnd(part, word.index + word[0].length);
          const top = range.getBoundingClientRect().top;
          if (previous !== undefined && top !== previous) {
            lines[lines.length - 1] += part.textContent.slice(
              start,
              word.index,
            );
            lines.push("");
            start = word.index;
          }
          previous = top;
        }
        lines[lines.length - 1] += part.textContent.slice(start);
      }
      return lines.map((s) => s.trim().replace(/\s+/g, " ")).join("\n");
    }
    let text = children.length ? "" : node.textContent.trim();
    // Preserve the browser's balanced line breaks for fixed-width text leaves.
    if (
      text &&
      (c.textWrapStyle === "balance" ||
        node.hasAttribute("data-measure-lines")) &&
      [...node.childNodes].every((c) => c.nodeType === 3)
    ) {
      text = measuredText(node.childNodes);
    }
    if (c.backdropFilter !== "none") unsupported.push("backdrop-filter");
    if (c.boxShadow !== "none") unsupported.push("box-shadow");
    const before = getComputedStyle(node, "::before");
    if (slot === "slider-track")
      style.rail = {
        bg: rgba(before.backgroundColor),
        radius: parseFloat(before.borderTopLeftRadius),
        insets: ["top", "right", "bottom", "left"].map((k) =>
          parseFloat(before[k]),
        ),
      };
    if (slot === "radio-indicator")
      style.dot = {
        width: parseFloat(before.width),
        height: parseFloat(before.height),
        bg: rgba(before.backgroundColor),
        radius: parseFloat(before.borderTopLeftRadius),
      };
    if (before.display !== "none" && before.boxShadow !== "none") {
      // A zero-blur shadow offset by one pixel on a padding-box pseudo
      // element exposes one stripe over the border. Preserve its CSS color.
      const rim = before.boxShadow.match(
        /(rgba?\([^)]+\)|color\([^)]+\)|oklab\([^)]+\)|oklch\([^)]+\)) 0px (-?1)px 0px 0px$/,
      );
      if (
        rim &&
        before.left === "0px" &&
        before.right === "0px" &&
        before.top === "0px" &&
        before.bottom === "0px"
      ) {
        const top = Number(rim[2]) < 0;
        const [a, b] = top ? style.corners : style.corners.slice(2).reverse();
        style.rim = { color: rgba(rim[1]), top, left: a, right: b };
      }
      unsupported.push("::before box-shadow");
    }
    // Inset shadows begin at the padding edge. Only a single vertical
    // pixel with no blur or spread can use the same native strip.
    const inset = c.boxShadow.match(
      /((?:rgba?|color|oklab|oklch)\([^)]+\)) 0px (-?1)px 0px 0px inset(?:,|$)/,
    );
    if (inset && !style.rim) {
      const top = Number(inset[2]) > 0;
      const [left, right] = top
        ? style.corners
        : style.corners.slice(2).reverse();
      style.rim = {
        color: rgba(inset[1]),
        top,
        left,
        right,
        inset: style.sides[top ? 0 : 2],
      };
    }
    if (c.letterSpacing !== "normal" && px("letterSpacing"))
      unsupported.push("letter-spacing");
    return {
      ...(node.classList.contains("sr-only") ? { screenReaderOnly: true } : {}),
      disabled: node.matches(":disabled,[aria-disabled=true]"),
      role: node.getAttribute("role"),
      slot,
      tag: node.localName,
      text,
      style,
      unsupported,
      bounds: [rect.x, rect.y, rect.width, rect.height],
      children: !children.length
        ? []
        : [...node.childNodes].flatMap((child) => {
            if (children.includes(child)) return [visit(child)];
            if (child.nodeType !== 3 || !child.textContent.trim()) return [];
            const range = document.createRange();
            range.selectNodeContents(child);
            const r = range.getBoundingClientRect();
            return [
              {
                slot: "text",
                tag: "#text",
                text: node.hasAttribute("data-measure-lines")
                  ? measuredText([child])
                  : child.textContent.trim(),
                children: [],
                unsupported: [],
                bounds: [r.x, r.y, r.width, r.height],
                style: {
                  ...style,
                  width: r.width,
                  height: r.height,
                  bg: [0, 0, 0, 0],
                  border: 0,
                  sides: [0, 0, 0, 0],
                  radius: 0,
                  bottomRadius: 0,
                  x: 0,
                  y: 0,
                  pr: 0,
                  pb: 0,
                  display: "inline",
                },
              },
            ];
          }),
    };
  }
  return visit(el);
}

export async function attachIcons(
  popup,
  card,
  selector = "svg",
  shortcuts = false,
) {
  if (shortcuts) selector += ",kbd";
  const icons = await popup.locator(selector).evaluateAll(async (nodes) =>
    Promise.all(
      nodes.map(async (svg) => {
        const canvas = document.createElement("canvas");
        canvas.width = svg.clientWidth;
        canvas.height = svg.clientHeight;
        const ctx = canvas.getContext("2d");
        if (svg.localName === "kbd") {
          // BuilderSans lacks the erase-left glyph in Roblox. Keep short
          // key chords in one mask so the fallback glyph keeps its advance.
          if (!svg.textContent.includes("⌫")) return null;
          const style = getComputedStyle(svg);
          ctx.font =
            style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(svg.textContent, canvas.width / 2, canvas.height / 2);
        } else {
          const image = new Image();
          // The SVG's intrinsic attributes can differ from its CSS viewport.
          // Give the decoder the layout box so preserveAspectRatio letterboxes
          // a square icon inside a taller line box instead of stretching it.
          const copy = svg.cloneNode(true);
          copy.setAttribute("width", String(canvas.width));
          copy.setAttribute("height", String(canvas.height));
          image.src =
            "data:image/svg+xml," +
            encodeURIComponent(new XMLSerializer().serializeToString(copy));
          await image.decode();
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        }
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const runs = [];
        for (let y = 0; y < canvas.height; y++)
          for (let x = 0; x < canvas.width; ) {
            const start = x,
              alpha = pixels[4 * (y * canvas.width + x) + 3];
            do {
              x++;
            } while (
              x < canvas.width &&
              pixels[4 * (y * canvas.width + x) + 3] === alpha
            );
            if (alpha) runs.push([start, y, x - start, alpha]);
          }
        if (!runs.length) throw Error("Empty SVG");
        return runs;
      }),
    ),
  );
  function attach(node) {
    if (node.tag === "svg" || (shortcuts && node.tag === "kbd")) {
      const mask = icons.shift();
      if (mask) node.runs = mask;
    }
    node.children.forEach(attach);
  }
  attach(card);
}
