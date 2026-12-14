// Recognize flat filled SVGs that can be painted as native rounded rectangles.
// Run inside the upstream page so class-based fills and the viewBox are resolved.
export function svgLayers(svg) {
  const root = svg.getBoundingClientRect();
  const ctx = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  return [...svg.children].flatMap((node) => {
    const paths = node.getAttribute("d")?.split(/(?=M)/);
    if (!paths || paths.length === 1) return [layer(node)];
    const parts = paths.map((d) => {
      const clone = node.cloneNode(false);
      clone.setAttribute("d", d);
      svg.appendChild(clone);
      try {
        return layer(clone);
      } finally {
        clone.remove();
      }
    });
    for (const [i, [x, y, w, h]] of parts.entries())
      if (
        parts
          .slice(0, i)
          .some(
            ([a, b, c, d]) => a < x + w && b < y + h && a + c > x && b + d > y,
          )
      )
        throw Error("Overlapping SVG subpaths");
    return parts;
  });
  function layer(node) {
    const s = getComputedStyle(node),
      matrix = node.getScreenCTM();
    if (
      !(node instanceof SVGGeometryElement) ||
      !matrix ||
      matrix.b ||
      matrix.c ||
      matrix.a <= 0 ||
      matrix.a !== matrix.d ||
      s.stroke !== "none" ||
      s.fill === "none" ||
      s.fill.startsWith("url(") ||
      s.opacity !== "1" ||
      s.fillOpacity !== "1"
    )
      throw Error("Unsupported SVG layer " + node.outerHTML);
    const box = node.getBBox();
    const { x, y, width: w, height: h } = box;
    if (![w, h].every(Number.isInteger) || w * h > 65536)
      throw Error("Unsupported SVG bounds");
    // Only accept a path if the fitted shape agrees at every pixel center.
    const corners = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([right, bottom]) => {
      let candidates = Array.from(
        { length: Math.floor(Math.min(w, h) / 2) + 1 },
        (_, i) => i,
      );
      for (let u = 0.5; u <= w / 2; u++)
        for (let v = 0.5; v <= h / 2; v++) {
          const inside = node.isPointInFill(
            new DOMPoint(x + (right ? w - u : u), y + (bottom ? h - v : v)),
          );
          candidates = candidates.filter(
            (r) =>
              Math.max(r - u, 0) ** 2 + Math.max(r - v, 0) ** 2 <= r * r ===
              inside,
          );
        }
      if (!candidates.length)
        throw Error("SVG path is not a rounded rectangle " + node.outerHTML);
      return candidates[0] * matrix.a;
    });
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = s.fill;
    ctx.fillRect(0, 0, 1, 1);
    const color = [...ctx.getImageData(0, 0, 1, 1).data];
    const r = node.getBoundingClientRect();
    return [
      r.left - root.left,
      r.top - root.top,
      r.width,
      r.height,
      ...corners,
      ...color,
    ];
  }
}
