import { writeFileSync, readFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

function graph(id) {
  const states = [],
    seen = new Map();
  function visit(path) {
    const pressed = window.replay(id, path);
    const key = pressed.join(",");
    if (!seen.has(key)) {
      if (states.length >= 64) throw Error("Unbounded toggle group");
      seen.set(key, states.length);
      states.push({ pressed, path, next: [] });
    }
    return seen.get(key);
  }
  visit([]);
  for (const s of states)
    for (let i = 0; i < s.pressed.length; i++)
      s.next.push(visit([...s.path, i]));
  return states;
}

export async function captureGroups(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter((id) =>
    /^p-toggle-group-\d+$/.test(id),
  );
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 let mount=0;
 window.replay=(id,path)=>{
 const Item=items[id];flushSync(()=>root.render(<Item key={++mount}/>));
 const buttons=()=>[...document.querySelectorAll("main button")];
 for(const index of path)flushSync(()=>buttons()[index].click());
 return buttons().map(b=>b.getAttribute("aria-pressed")==="true");
 };
 `,
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(3500);
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const root = page.locator("main [data-slot=toggle-group]");
      const controls = root.locator("button");
      const clear = () => page.mouse.move(width - 1, 790);
      const tips = page.locator("[data-slot=tooltip-popup]");
      for (const id of ids) {
        try {
          const states = await page.evaluate(graph, id);
          const views = [],
            popups = [],
            navigation = [];
          const hasTips = inventory.examples[id].components.includes("tooltip");
          for (const state of states) {
            await clear();
            await page.evaluate(
              async ([id, path]) => {
                window.replay(id, path);
                await document.fonts.ready;
              },
              [id, state.path],
            );
            await settle(page);
            const view = await root.evaluate(inspect);
            if (views.length === 0) await attachIcons(root, view);
            geometry(view, view, [0, 0, width, 800], [0, 0, width, 800]);
            const buttons = view.children.filter((n) => n.tag === "button");
            const separators = view.children.filter(
              (n) => n.slot === "separator",
            );
            if (buttons.length !== state.pressed.length || !buttons.length)
              throw Error("Unexpected group structure");
            for (const [i, button] of buttons.entries()) {
              button.choice = true;
              const target = controls.nth(i);
              const rect = await target.boundingBox();
              await page.mouse.move(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2,
              );
              await settle(page);
              const hot = await root.evaluate(inspect);
              button.hover = hot.children.filter((n) => n.tag === "button")[i];
              for (const node of [button, button.hover])
                for (const child of node.children)
                  child.style.opacity *= node.style.opacity;
              const lines = hot.children.filter((n) => n.slot === "separator");
              separators.forEach((node, j) =>
                (node.style.overlays ??= []).push(lines[j].style.before),
              );
              if (hasTips && !views.length) {
                await tips.waitFor();
                await settle(page);
                popups.push(await tips.evaluate(inspect));
                await clear();
                await tips.waitFor({ state: "hidden" });
              }
            }
            views.push(view);
          }
          await clear();
          const vertical =
            (await root.getAttribute("aria-orientation")) === "vertical" ||
            views[0].style.direction === "column";
          const focus = [];
          for (let i = 0; i < states[0].pressed.length; i++) {
            const target = controls.nth(i);
            const destinations = [];
            if (await target.isEnabled()) {
              for (const key of [
                vertical ? "ArrowDown" : "ArrowRight",
                vertical ? "ArrowUp" : "ArrowLeft",
                "Home",
                "End",
              ]) {
                await target.focus();
                await page.keyboard.press(key);
                await settle(page);
                destinations.push(
                  await controls.evaluateAll((nodes) =>
                    nodes.indexOf(document.activeElement),
                  ),
                );
              }
            }
            navigation.push(destinations);
            if (destinations.length) {
              await target.focus();
              await settle(page);
              const style = (await target.evaluate(inspect)).style;
              if (!style.ring) throw Error("Missing focus ring " + i);
              const offset = style.ringOffset ?? 0;
              focus[i] = {
                color: style.ring.color,
                width: style.ring.width - offset,
                offset,
              };
            }
          }
          for (const view of views)
            view.children
              .filter((n) => n.choice)
              .forEach((button, i) => {
                if (focus[i]) button.style.keyRing = focus[i];
              });
          rows[id] = { states, views, tips: popups, navigation, vertical };
        } catch (e) {
          throw Error(id + ": " + e.stack);
        }
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/toggle-groups.json", JSON.stringify(result));
  writeGroupProbe(result);
  return result;
}

export function writeGroupProbe(result) {
  const cases = {};
  for (const [mode, groups] of Object.entries(result)) {
    const rows = (cases[mode] = {});
    for (const [
      name,
      { states, views, tips, navigation, vertical },
    ] of Object.entries(groups)) {
      const color = (rgb, opacity = 1) => ({
        rgb,
        fade: 1 - (rgb[3] * opacity) / 255,
      });
      const paint = (n) => color(n.style.bg, n.style.opacity);
      let current = 0;
      const route = [];
      for (let target = 1; target < states.length; target++) {
        const queue = [[current, []]],
          seen = new Set([current]);
        for (const [i, path] of queue) {
          if (i === target) {
            route.push(...path);
            current = i;
            break;
          }
          states[i].next.forEach((dest, j) => {
            if (!seen.has(dest)) {
              seen.add(dest);
              queue.push([dest, [...path, [j + 1, dest]]]);
            }
          });
        }
        if (current !== target) throw Error("Unreachable toggle state " + name);
      }
      rows[name] = {
        states,
        route,
        nav: navigation,
        vertical,
        ring: views[0].children[0].style.keyRing,
        tips: tips.map((n) => {
          while (n.children.length) n = n.children[0];
          return n.text;
        }),
        views: views.map((view) => ({
          buttons: view.children
            .filter((n) => n.choice)
            .map((n) => ({
              ...paint(n),
              bounds: n.bounds,
              disabled: n.disabled,
              hot: paint(n.hover),
            })),
          lines: view.children
            .filter((n) => n.slot === "separator")
            .map((n) =>
              [n.style.before, ...n.style.overlays].map((c) => color(c)),
            ),
        })),
      };
    }
  }
  writeFileSync(
    "dist/toggle-groups.luau",
    readFileSync("tests/toggle-groups.luau", "utf8").replace(
      "-- REFERENCE",
      () =>
        "local cases=game:GetService('HttpService'):JSONDecode([=[" +
        JSON.stringify(cases) +
        "]=])",
    ),
  );
}
