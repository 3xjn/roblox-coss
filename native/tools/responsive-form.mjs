// Mobile profile forms put the actions in the panel's last grid row.
// Split at that measured row so the existing footer renderer owns the
// buttons, while the editor keeps the same parent in all focus states.
export function normalizeResponsiveForm(form, views) {
  if (form.children.length !== 1) return;
  const [scroll] = form.children;
  const viewport = scroll.children[0];
  const content = viewport.children[0];
  const panel = content.children[0];
  const footer = panel.children.at(-1);
  if (
    panel.slot !== "drawer-panel" ||
    footer.style.display !== "flex" ||
    !footer.children.every((child) => child.tag === "button") ||
    !footer.children.some((child) => child.slot === "drawer-close")
  )
    throw Error("Unsupported inline form actions");
  const [x, y, width, height] = panel.bounds;
  const [left, top, w, h] = footer.bounds;
  const split = top - y;
  for (const view of [panel, ...views]) {
    const row = view.children.pop();
    if (row.bounds[1] - view.bounds[1] !== split || row.bounds[3] !== h)
      throw Error("Form actions moved on focus");
    const last = view.children.at(-1).bounds;
    view.style.pb = split - (last[1] - view.bounds[1] + last[3]);
    view.bounds[3] = view.style.height = split;
  }
  for (const node of [scroll, viewport, content])
    node.bounds[3] = node.style.height = split;
  footer.slot = "drawer-footer";
  footer.bounds = [x, top, width, height - split];
  Object.assign(footer.style, {
    x: left - x,
    pr: x + width - left - w,
    pb: height - split - h,
    width,
    height: height - split,
  });
  form.children.push(footer);
}
