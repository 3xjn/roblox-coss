import { readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

// Derive the transition table from actual clicks, including controlled
// actions. Each reachable state is replayed from a fresh upstream mount.
export async function captureDisclosures(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter((n) =>
    /^p-accordion-\d+$/.test(n),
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
 for(const i of path) flushSync(()=>buttons()[i].click());
 return {open:buttons().filter(b=>b.hasAttribute("aria-expanded")).map(b=>b.getAttribute("aria-expanded")==="true"),status:document.querySelector("main p")?.innerText??"",count:buttons().length};
 };
 `,
  );
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const root = page.locator("main > *");
      for (const id of ids) {
        const states = await page.evaluate((id) => {
          const queue = [],
            seen = new Map();
          function discover(path) {
            const snap = window.replay(id, path);
            const key = JSON.stringify(snap);
            if (!seen.has(key)) {
              if (queue.length >= 32)
                throw Error("Unbounded disclosure graph " + id);
              seen.set(key, queue.length);
              queue.push({ ...snap, path, next: [] });
            }
            return seen.get(key);
          }
          discover([]);
          for (const s of queue)
            for (let i = 0; i < s.count; i++)
              s.next.push(discover([...s.path, i]));
          return queue;
        }, id);
        const views = [];
        for (const state of states) {
          await page.evaluate(
            async ([id, path]) => {
              window.replay(id, path);
              await document.fonts.ready;
            },
            [id, state.path],
          );
          await settle(page);
          await page.waitForFunction(
            () =>
              !document.querySelector(
                "main [data-ending-style],main [data-starting-style]",
              ),
            undefined,
            { timeout: 1500 },
          );
          await settle(page);
          const view = await root.evaluate(inspect);
          await attachIcons(root, view);
          const layouts = await root
            .locator("[data-slot=accordion-panel] > div")
            .evaluateAll((nodes) =>
              nodes.map((el) => {
                if (
                  el.childNodes.length !== 1 ||
                  el.firstChild.nodeType !== Node.TEXT_NODE
                )
                  throw Error("Expected plain panel copy");
                const cache = (window.wrapCache ??= new Map());
                const key = getComputedStyle(el).font + el.textContent;
                if (cache.has(key)) return cache.get(key);
                const clone = el.cloneNode(true);
                clone.style.cssText =
                  "position:fixed;visibility:hidden;left:0;top:0;";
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
              }),
            );
          const list = view.slot === "accordion" ? view : view.children[0];
          for (const item of list.children)
            if (item.children[1])
              item.children[1].children[0].style.wraps = layouts.shift();
          await page.evaluate(
            () => (document.querySelector("main").style.width = "326px"),
          );
          const other = await root.evaluate(inspect);
          await page.evaluate(
            () => (document.querySelector("main").style.width = ""),
          );
          geometry(view, other, [0, 0, width, 800], [0, 0, 326, 800]);
          const items = await page
            .locator("[data-slot=accordion-item]")
            .evaluateAll((nodes) =>
              nodes.map(
                (n) =>
                  !!n.querySelector("[data-slot=accordion-panel]")
                    ?.offsetHeight,
              ),
            );
          if (JSON.stringify(items) !== JSON.stringify(state.open))
            throw Error(
              id + " replay mismatch " + JSON.stringify({ state, items }),
            );
          views.push(view);
        }
        const action = page.locator("main [data-slot=button]");
        if (await action.count()) {
          await action.hover();
          await settle(page);
          views[0].children[1].children[0].hover =
            await action.evaluate(inspect);
          await page.mouse.move(width - 1, 790);
        }
        await page.evaluate((id) => window.replay(id, []), id);
        const triggers = page.locator("[data-slot=accordion-trigger]");
        await settle(page);
        await page.keyboard.press("Tab");
        await triggers.first().focus();
        await settle(page);
        await page.keyboard.press("Tab");
        await settle(page);
        const focused = page.locator(
          "[data-slot=accordion-trigger]:focus-visible",
        );
        if (
          (await focused.count()) !== 1 ||
          !(await triggers.nth(1).evaluate((t) => t === document.activeElement))
        )
          throw Error(
            "Unexpected keyboard behavior " +
              id +
              " " +
              (await page.evaluate(() => [
                document.activeElement.innerText,
                document.activeElement.matches(":focus-visible"),
              ])),
          );
        const focus = await focused.evaluate(inspect);
        if (!focus.style.ring) throw Error("Missing keyboard focus ring " + id);
        rows[id] = { states, views, focus };
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/disclosures.json", JSON.stringify(result));
  writeProbe(result);
  return result;
}

export function writeProbe(result) {
  const cases = {},
    routes = {};
  for (const [mode, groups] of Object.entries(result)) {
    cases[mode] = {};
    for (const [id, { states, views }] of Object.entries(groups)) {
      cases[mode][id] = views.map((view, i) => {
        const items = (view.slot === "accordion" ? view : view.children[0])
          .children;
        const triggers = items.map((item) => item.children[0].children[0]);
        return {
          next: states[i].next,
          items: items.map((item) => item.bounds),
          titles: triggers.map((t) => t.children[0].text),
          angles: triggers.map((t) => t.children[1].style.rotation),
          texts: items.map((item) => item.children[1]?.children[0].text ?? ""),
          status: states[i].status,
        };
      });
      // Walk to every state from the previous one along the shortest path.
      let current = 0;
      const route = (routes[id] = []);
      for (let target = 1; target < states.length; target++) {
        const queue = [[current, []]],
          seen = new Set([current]);
        for (const [i, path] of queue) {
          if (i === target) {
            route.push(...path);
            current = i;
            break;
          }
          states[i].next.forEach((next, j) => {
            if (!seen.has(next)) {
              seen.add(next);
              queue.push([next, [...path, [j + 1, next]]]);
            }
          });
        }
        if (current !== target) throw Error("Unreachable state " + id);
      }
    }
  }
  const fixture = (key, obj) =>
    "local " +
    key +
    "=game:GetService('HttpService'):JSONDecode([=[" +
    JSON.stringify(obj) +
    "]=])";
  writeFileSync(
    "dist/disclosures.luau",
    readFileSync("tests/disclosures.luau", "utf8").replace(
      "-- REFERENCE",
      () => fixture("cases", cases) + "\n" + fixture("routes", routes),
    ),
  );
}
