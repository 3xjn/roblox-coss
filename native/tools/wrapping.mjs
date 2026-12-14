// Runs inside Chromium. Keep CSS line breaks at each intrinsic width threshold.
export function textLayouts(nodes) {
  return nodes.map((el) => {
    if (el.childNodes.length !== 1 || el.firstChild.nodeType !== Node.TEXT_NODE)
      throw Error("Expected plain panel copy");
    const cache = (window.wrapCache ??= new Map());
    const key = getComputedStyle(el).font + el.textContent;
    if (cache.has(key)) return cache.get(key);
    const clone = el.cloneNode(true);
    clone.style.cssText = "position:fixed;visibility:hidden;left:0;top:0;";
    el.parentNode.appendChild(clone);
    const range = document.createRange();
    const words = [...clone.textContent.matchAll(/[^\s-]+-?|-+/g)];
    function measure(width) {
      clone.style.width = width + "px";
      const lines = [];
      let previous;
      for (const w of words) {
        range.setStart(clone.firstChild, w.index);
        range.setEnd(clone.firstChild, w.index + w[0].length);
        const top = range.getBoundingClientRect().top;
        if (top !== previous) lines.push(w.index);
        previous = top;
      }
      return [
        width,
        clone.offsetHeight,
        lines
          .map((start, i) =>
            clone.textContent.slice(start, lines[i + 1]).trim(),
          )
          .join("\n"),
      ];
    }
    // Widening a greedy text block cannot undo an earlier line break
    // change. Subdivide only ranges with different endpoint layouts.
    const rows = [];
    function split(a, b) {
      if (a[2] === b[2]) return;
      if (b[0] === a[0] + 1) {
        rows.push(b);
        return;
      }
      const mid = measure(Math.floor((a[0] + b[0]) / 2));
      split(a, mid);
      split(mid, b);
    }
    const first = measure(1);
    rows.push(first);
    split(
      first,
      measure(
        Math.ceil(
          clone.scrollWidth +
            clone.textContent.length *
              parseFloat(getComputedStyle(el).fontSize),
        ),
      ),
    );
    clone.remove();
    cache.set(key, rows);
    return rows;
  });
}
