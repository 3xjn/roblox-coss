import { geometry, settle } from "./tabs.mjs";
import { embedAvatar } from "./avatars.mjs";

const flat = (n) => [n, ...n.children.flatMap(flat)];
export async function mentionGroups(
  page,
  box,
  popup,
  items,
  menu,
  inspect,
  src,
) {
  const urls = new Map(
    [...src.matchAll(/\["([^"]+)", "[^"]+", "([\da-f-]+)"\]/g)].map(
      ([, name, photo]) => [
        name,
        src
          .match(/\x60(https:\/\/images\.unsplash\.com\/photo-.*)\x60/)[1]
          .replace("${id}", photo),
      ],
    ),
  );
  const main = page.locator("main");
  async function read(width) {
    await main.evaluate((n, w) => (n.style.width = w + "px"), width);
    await settle(page);
    return popup.evaluate(inspect);
  }
  const other = await read(368),
    root = await read(320);
  geometry(root, other, root.bounds, other.bounds);
  const list = flat(root).find((n) => n.slot === "composer-list");
  const footer = root.children.at(-1);
  footer.y = 0;
  footer.x = [0, 0];
  footer.w = [1, 0];
  const sections = list.children;
  menu.sections = sections.map((n) => ({
    ...n.children[0],
    x: [0, 0],
    y: 0,
    w: [1, 0],
  }));
  menu.spacing =
    sections[1].bounds[1] - sections[0].bounds[1] - sections[0].bounds[3];
  menu.footer = footer;
  menu.rows = [];
  const ids = await items.evaluateAll((ns) => ns.map((n) => n.dataset.id));
  for (const [group, section] of sections.entries()) {
    for (const node of section.children.slice(1)) {
      const [avatar, info, badges] = node.children;
      const [title, subtitle] = info.children;
      const kind = ids[menu.rows.length].split(":")[0];
      const label = title.text;
      const tags = (badges?.children ?? []).map(
        (n) => flat(n).find((c) => c.text).text,
      );
      if (kind === "member") {
        const fallback = avatar.children.find(
          (n) => n.slot === "avatar-fallback",
        );
        if (!fallback || !urls.has(label))
          throw Error("Missing avatar for " + label);
        await embedAvatar(page, fallback, {
          url: urls.get(label),
          size: fallback.bounds[2],
        });
      }
      for (const n of flat(node))
        if (n.style.sides.some((side) => side !== n.style.sides[0]))
          n.partial = true;
      menu.rows.push({
        label,
        group,
        kind,
        search: label.toLowerCase(),
        description: kind === "member" ? subtitle.text : tags.join("\n"),
        body: node,
        layers: [],
      });
    }
  }
  const token = box.locator("[data-slot=composer-token]");
  for (const [i, row] of menu.rows.entries()) {
    if (i) await page.keyboard.type(menu.trigger);
    await items.nth(i).click();
    await token.waitFor();
    const surface = await token.evaluate(inspect);
    geometry(surface, surface, surface.bounds, surface.bounds);
    const label = surface.children.at(-1);
    if (label.text !== (row.kind === "tag" ? "" : menu.trigger) + row.label)
      throw Error("Unexpected chip " + label.text);
    const wrap = surface.children.find((n) => n.slot === "composer-token-icon");
    const icon = wrap?.children[0];
    if (icon) {
      icon.x[1] += wrap.x[1];
      icon.y += wrap.y;
    }
    surface.children = [];
    row.chip = { surface, label, icon };
    await box.press("Enter");
    await token.waitFor({ state: "detached" });
    await box.focus();
  }
}
