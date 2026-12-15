import { readFileSync } from "node:fs";
import { mentionGroups } from "./mention-groups.mjs";
import { registry } from "./registry.mjs";
import { geometry, settle } from "./tabs.mjs";

// The dictionary is finite. Run upstream's ranking and limit over every
// possible substring once, including keyword aliases, outside the game.
let dictionary;
async function emojiIndex() {
  if (dictionary) return dictionary;
  const { transformSync } = await import("esbuild");
  const { code } = transformSync(
    readFileSync(registry + "/chat-demo/chat-demo-emoji.ts", "utf8"),
    { loader: "ts", format: "esm" },
  );
  const { EMOJI, searchEmoji } = await import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
  );
  const lookup = Object.create(null);
  const indices = new Map(EMOJI.map((e, i) => [e.shortcode, i]));
  for (const { shortcode, keywords } of EMOJI)
    for (const word of [shortcode, ...keywords])
      for (let i = 0; i < word.length; i++)
        for (let j = i + 1; j <= word.length; j++) {
          const q = word.slice(i, j);
          if (lookup[q]) continue;
          const results = searchEmoji(q);
          if (results.length) lookup[q] = results.map((r) => indices.get(r.id));
        }
  dictionary = { lookup, items: EMOJI };
  return dictionary;
}

// Hold the search callback until the loading state is measured. Releasing
// it lets the same browser instance render the real result set.
async function loadingState(page, popup, inspect, attachIcons) {
  const svg = popup.locator("[data-slot=composer-status] svg");
  const period = await svg.evaluate((n) => {
    const seconds = parseFloat(getComputedStyle(n).animationDuration);
    n.style.animation = "none";
    return seconds;
  });
  await settle(page);
  const panel = await popup.evaluate(inspect);
  await attachIcons(popup, panel);
  const children = panel.children[0].children[0].children;
  const label = children.find((c) => c.text);
  const spinner = children.find((c) => c.runs);
  if (!label || !spinner || !period) throw Error("Missing search status");
  for (const n of [label, spinner]) {
    n.x =
      n === spinner
        ? [1, n.bounds[0] - panel.bounds[0] - panel.bounds[2]]
        : [0, n.bounds[0] - panel.bounds[0]];
    n.w = [0, n.bounds[2]];
    n.y = n.bounds[1] - panel.bounds[1];
  }
  panel.children = [];
  panel.x = [0, 0];
  panel.w = [1, 0];
  panel.y = 0;
  const delay = await page.evaluate(() => window.resumeSearch());
  return { panel, label, spinner, period, delay };
}

// The list and committed token use different icon sizes. Capture every
// rendered choice so the application controls the icon and label, and
// verify the plain-text representation independently through submission.
async function captureChips(page, box, menu, inspect, attachIcons) {
  const items = page.locator("[data-slot=composer-item]");
  const token = box.locator("[data-slot=composer-token][data-variant=chip]");
  const status = page.locator('p[role="status"]');
  for (const [i, row] of menu.rows.entries()) {
    if (i) await page.keyboard.type(menu.trigger);
    await items.nth(i).click();
    await token.waitFor();
    const surface = await token.evaluate(inspect);
    await attachIcons(token, surface);
    geometry(surface, surface, surface.bounds, surface.bounds);
    const wrapper = surface.children.find(
      (n) => n.slot === "composer-token-icon",
    );
    const icon = wrapper?.children[0];
    const label = surface.children.find(
      (n) => n.slot === "composer-token-label",
    );
    if (!icon?.runs || label?.text !== row.label)
      throw Error("Missing composer chip content for " + row.label);
    icon.x[1] += wrapper.x[1];
    icon.y += wrapper.y;
    icon.style.opacity *= wrapper.style.opacity;
    surface.children = [];
    row.chip = { surface, icon, label };
    await box.press("Enter");
    await token.waitFor({ state: "detached" });
    if (
      !(await status.textContent()).trimEnd().endsWith(menu.trigger + row.label)
    )
      throw Error("Unexpected composer chip submission for " + row.label);
    await box.focus();
  }
}

// Use the actual live list rather than interpreting arrays and JSX branches.
export async function suggestions(page, id, box, inspect, attachIcons) {
  const src = readFileSync(registry + "/particles/" + id + ".tsx", "utf8");
  const triggers = [
    ...new Set([...src.matchAll(/character: "(.)"/g)].map((m) => m[1])),
  ];
  if (!triggers.length) return;
  const prefix = src.includes("startsWith(item.label, query)");
  const menus = [];
  for (const trigger of triggers) {
    await box.fill("");
    await box.focus();
    const emoji = src.includes("searchEmoji(query.text)")
      ? await emojiIndex()
      : undefined;
    const probe = emoji
      ? Object.keys(emoji.lookup).sort(
          (a, b) => emoji.lookup[b].length - emoji.lookup[a].length,
        )[0]
      : "";
    const pending = src.includes("ComposerStatus");
    if (pending)
      await page.evaluate(() => {
        const timer = window.setTimeout;
        window.setTimeout = (callback, delay, ...args) => {
          if (!delay) return timer(callback, delay, ...args);
          window.setTimeout = timer;
          window.resumeSearch = () => {
            callback(...args);
            return delay / 1000;
          };
          return 0;
        };
      });
    const grouped = src.includes("mentionAndKeepOpen");
    if (grouped)
      await page.route("https://images.unsplash.com/**", (route) =>
        route.abort(),
      );
    await page.keyboard.type(trigger + probe);
    const popup = page.locator("[data-slot=composer-popup]"),
      items = popup.locator("[data-slot=composer-item]");
    const loading = pending
      ? await loadingState(page, popup, inspect, attachIcons)
      : undefined;
    await items.first().waitFor();
    await settle(page);
    const surface = await popup.evaluate(inspect);
    const composer = await page.locator("[data-slot=composer]").boundingBox();
    const gap =
      surface.bounds[1] >= composer.y
        ? surface.bounds[1] - composer.y - composer.height
        : composer.y - surface.bounds[1] - surface.bounds[3];
    if (gap < 0) throw Error("Suggestions overlap the composer");
    const hot = await items.first().evaluate(inspect);
    await box.press("ArrowDown");
    await settle(page);
    const idle = await items.first().evaluate(inspect);
    if (String(hot.style.bg) === String(idle.style.bg))
      throw Error("Missing composer highlight");
    const rows = [];
    const count = emoji?.items.length ?? (await items.count());
    for (let i = 0; !grouped && i < count; i++) {
      const entry = emoji?.items[i];
      if (entry) {
        const query = emoji.lookup[entry.shortcode]?.includes(i)
          ? entry.shortcode
          : Object.keys(emoji.lookup).find((q) => emoji.lookup[q].includes(i));
        if (!query) throw Error("Unreachable emoji " + entry.shortcode);
        await box.fill(trigger + query);
        await page.waitForFunction(
          (expected) =>
            [...document.querySelectorAll("[data-slot=composer-item]")].some(
              (n) => n.textContent === expected,
            ),
          entry.emoji + ":" + entry.shortcode + ":",
        );
      }
      const item = entry
        ? items.filter({ hasText: ":" + entry.shortcode + ":" })
        : items.nth(i);
      const row = await item.evaluate(inspect);
      await attachIcons(item, row);
      geometry(row, row, row.bounds, row.bounds);
      const layers = [];
      function visit(n, opacity) {
        n.style.opacity *= opacity;
        if (n.text || n.runs) {
          n.x = [0, n.bounds[0] - row.bounds[0]];
          n.y = n.bounds[1] - row.bounds[1];
          layers.push(n);
        }
        n.children.forEach((c) => visit(c, n.style.opacity));
      }
      if (row.text) {
        // A bare text node follows the same content inset as a label span.
        row.x = [0, row.style.x];
        row.w = [1, -row.style.x - row.style.pr];
        row.y = 0;
        row.style = { ...row.style, bg: [0, 0, 0, 0], radius: 0 };
        layers.push(row);
      } else visit(row, 1);
      const label = entry?.shortcode ?? layers.find((n) => n.text).text;
      rows.push({
        label,
        insert: entry?.emoji,
        description: loading ? layers[1].text : undefined,
        search: label.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
        layers,
      });
    }
    if (emoji) {
      await box.fill("");
      await items.first().waitFor({ state: "detached" });
      await page.keyboard.type(trigger + probe);
      await settle(page);
      const actual = await items.allTextContents();
      const expected = emoji.lookup[probe].map(
        (i) => rows[i].insert + ":" + rows[i].label + ":",
      );
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        throw Error("Emoji ranking mismatch");
    }
    const inset = hot.bounds[0] - surface.bounds[0];
    const height = hot.bounds[3];
    const max = surface.bounds[3];
    const scrollbar = await popup
      .locator("[data-slot=scroll-area-scrollbar]")
      .count();
    for (const n of [surface, hot, idle]) {
      n.text = "";
      n.children = [];
      n.x = [0, 0];
      n.w = [1, 0];
      n.y = 0;
    }
    menus.push({
      trigger,
      lookup: emoji?.lookup,
      loading,
      prefix,
      gap,
      inset,
      height,
      max,
      scrollbar: scrollbar ? surface.bounds[2] - 2 * inset - hot.bounds[2] : 0,
      surface,
      hot,
      idle,
      rows,
    });
    if (grouped) {
      await mentionGroups(page, box, popup, items, menus.at(-1), inspect, src);
      continue;
    }
    if (src.includes('variant="chip"')) {
      await captureChips(page, box, menus.at(-1), inspect, attachIcons);
      continue;
    }
    if (emoji) await items.nth(1).click();
    else await box.press("Enter");
    await settle(page);
    const value = await box.innerText();
    if (
      value.trim() !==
      (emoji ? rows[emoji.lookup[probe][1]].insert : trigger + rows[1].label)
    )
      throw Error("Unexpected composer insertion " + value);
    await box.press("Enter");
    await settle(page);
    if ((await box.innerText()).trim()) throw Error("Draft not cleared");
  }
  return menus;
}
