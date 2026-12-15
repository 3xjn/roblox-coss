import { inspect, attachIcons } from "./inspect.mjs";
import { settle } from "./tabs.mjs";

const flat = (n) => [n, ...n.children.flatMap(flat)];
export async function captureDrawerMenu(page, popup, surface) {
  const panel = flat(surface).find((n) => n.slot === "drawer-panel");
  if (panel.children[0].slot !== "drawer-menu")
    throw Error("Expected drawer menu");
  await attachIcons(popup, surface);
  const items = flat(panel).filter(
    (n) => n.tag === "button" || ["radio", "checkbox"].includes(n.role),
  );
  const nodes = popup.locator('button,[role="checkbox"],[role="radio"]');
  if (items.length !== (await nodes.count()))
    throw Error("Drawer menu item count");
  const checks = await nodes.evaluateAll((ns) =>
    ns.map((n) => n.getAttribute("aria-checked") === "true"),
  );
  const radio = items.findIndex((n, i) => n.role === "radio" && checks[i]);
  for (const [i, item] of items.entries()) {
    const target = nodes.nth(i);
    if (item.disabled) continue;
    await target.hover();
    await settle(page);
    item.hot = (await target.evaluate(inspect)).style;
    await page.mouse.move(1, 1);
    if (!["checkbox", "radio"].includes(item.role)) continue;
    item.initial = checks[i];
    const k =
      checks[i] && item.role === "radio"
        ? items.findIndex((n, j) => n.role === "radio" && j !== i)
        : i;
    await nodes.nth(k).click();
    await page.mouse.move(1, 1);
    await settle(page);
    if (((await target.getAttribute("aria-checked")) === "true") === checks[i])
      throw Error("Drawer selection did not change");
    const alt = await target.evaluate(inspect);
    await attachIcons(target, alt);
    if (alt.bounds.join() !== item.bounds.join())
      throw Error("Unexpected selection resize");
    item.alternate = alt;
    await nodes.nth(item.role === "radio" ? radio : i).click();
    await page.mouse.move(1, 1);
    await settle(page);
  }
  // Flatten only layout wrappers. Hidden form proxies take no part in visual order.
  const rows = flat(panel).filter(
    (n) =>
      items.includes(n) ||
      ["drawer-menu-group-label", "drawer-menu-separator"].includes(n.slot),
  );
  for (const row of rows) {
    for (const state of [row, row.alternate].filter(Boolean)) {
      for (const child of state.children) {
        if (child.bounds[0] > state.bounds[0] + state.bounds[2] / 2)
          child.inlineEnd = true;
        if (child.text && child.bounds[2] > state.bounds[2] / 2) {
          child.style.width = child.bounds[2];
          child.menuText = true;
        }
      }
    }
  }
  panel.children = rows;
  panel.drawerMenu = true;
}

export async function swipeOpen(page, trigger, button) {
  const host = page.locator("main > div");
  const tree = await host.evaluate(inspect);
  const [rail, body] = tree.children;
  const span = rail.children[0];
  const meta = await trigger.evaluate((n) => {
    const s = getComputedStyle(n.querySelector("span"));
    return {
      dir: n.dataset.swipeDirection,
      upper: s.textTransform === "uppercase",
      rotate: parseFloat(s.rotate),
      style: getComputedStyle(n).borderRightStyle,
    };
  });
  if (meta.dir !== "right" || meta.rotate !== 90 || meta.style !== "dashed")
    throw Error("Unsupported swipe orientation");
  if (meta.upper) span.text = span.text.toUpperCase();
  span.style.width = span.bounds[3];
  span.style.height = span.bounds[2];
  const paragraph = body.children[0];
  paragraph.text = paragraph.text.replaceAll("\n", " ");
  button.swipe = tree;
  button.unsupported.push(
    "native balanced wrapping, dashed edge and release velocity",
  );
  const [x, y, w, h] = button.bounds;
  await page.mouse.move(x + w / 2, y + h / 2);
  await page.mouse.down();
  await page.mouse.move(
    x + Math.min(page.viewportSize().width - 2, 480),
    y + h / 2,
    { steps: 15 },
  );
  await page.mouse.up();
}
