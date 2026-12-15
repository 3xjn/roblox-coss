export async function scrollMetrics(root, view) {
  const viewport = root.locator("[data-slot=scroll-area-viewport]");
  const panel = view.children.find((n) => n.slot === "scroll-area-viewport");
  const spec = await viewport.evaluate((el) => {
    const s = getComputedStyle(el),
      root = getComputedStyle(document.documentElement);
    const size = s.getPropertyValue("--fade-size").trim();
    if (s.maskImage !== "none" && !size.endsWith("rem"))
      throw Error("Unsupported scroll mask");
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = root.backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    return {
      width: el.scrollWidth > el.clientWidth ? el.scrollWidth : 0,
      height: el.scrollHeight > el.clientHeight ? el.scrollHeight : 0,
      fade:
        s.maskImage === "none"
          ? 0
          : parseFloat(size) * parseFloat(root.fontSize),
      background: [...ctx.getImageData(0, 0, 1, 1).data],
    };
  });
  const bars = view.children.filter((n) => n.slot === "scroll-area-scrollbar");
  if (
    !bars.length ||
    bars.length !== Number(!!spec.width) + Number(!!spec.height)
  )
    throw Error("Missing scrollbars");
  const bar = bars[0],
    thumb = bar.children[0];
  const margin = Math.min(
    bar.bounds[0] - panel.bounds[0],
    bar.bounds[1] - panel.bounds[1],
  );
  const thickness = Math.min(bar.style.width, bar.style.height);
  const timings = await root
    .locator("[data-slot=scroll-area-scrollbar]")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      return [parseFloat(s.transitionDuration), parseFloat(s.transitionDelay)];
    });
  return {
    ...spec,
    margin,
    thickness,
    color: thumb.style.bg,
    radius: thumb.style.radius,
    duration: timings[0],
    delay: timings[1],
  };
}
export async function activeScroll(root) {
  return await root
    .locator("[data-slot=scroll-area-scrollbar]")
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      if (Number(s.opacity) !== 1) throw Error("Expected visible scrollbar");
      return {
        show: parseFloat(s.transitionDuration),
        curve: s.transitionTimingFunction,
      };
    });
}
