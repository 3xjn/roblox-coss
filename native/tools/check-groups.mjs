import { wrapsField } from "./registry.mjs";
import { writeFileSync, readFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { captureSubmit } from "./radios.mjs";
import { checkMachine } from "./check-machine.mjs";

function flat(n) {
  return [n, ...n.children.flatMap(flat)];
}
function normalize(n, opacity = 1) {
  n.style.opacity *= opacity;
  n.children = n.children.filter((c) => c.tag !== "input");
  n.children.forEach((c) => normalize(c, n.style.opacity));
  if (n.tag === "label") {
    const boxes = flat(n).filter((c) => c.slot === "checkbox");
    if (boxes.length !== 1) throw Error("Expected a labelled checkbox");
    n.choice = true;
    n.disabled = boxes[0].disabled;
  }
  return n;
}
export function checkboxBundle(ids) {
  return browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 let sequence=0;
 window.mount=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={++sequence}/>))};
 window.hit=n=>flushSync(()=>n.click());`,
  );
}
export function replay({ id, path }) {
  window.mount(id);
  const labels = [...document.querySelectorAll("main label")];
  const marks = () =>
    [...document.querySelectorAll("main [role=checkbox]")].map((n) =>
      n.getAttribute("aria-checked"),
    );
  const trace = [marks()];
  for (const i of path) {
    window.hit(labels[i]);
    trace.push(marks());
  }
  // Synthetic label clicks can transfer keyboard-visible focus. Capture
  // resting paint separately from the focused ring below.
  document.activeElement?.blur();
  return trace;
}
export function verify(g, trace, path) {
  let current = 0;
  return trace.map((marks, i) => {
    if (i) current = g.states[current].next[path[i - 1]];
    const index = g.states[current].view;
    if (marks.join() !== g.views[index].marks.join())
      throw Error(
        "Checkbox mismatch at " +
          path.slice(0, i) +
          " got " +
          marks +
          " expected " +
          g.views[index].marks,
      );
    return index;
  });
}
export async function captureChecks(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter(
    (id) =>
      wrapsField(inventory, id, "checkbox-group") ||
      /^p-checkbox-group-\d+$/.test(id),
  );
  const machines = {};
  for (const id of ids) machines[id] = await checkMachine(id);
  const { code, css } = await checkboxBundle(ids);
  const result = {};
  async function mode(theme, width) {
    const rows = (result[theme + (width === 390 ? "compact" : "wide")] = {});
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    page.setDefaultTimeout(5000);
    try {
      await page.setContent(documentHTML(theme, faces, css));
      await page.addScriptTag({ content: code });
      const root = page.locator("main>:first-child");
      const capture = async () => normalize(await root.evaluate(inspect));
      for (const id of ids)
        try {
          const machine = machines[id],
            views = [];
          await page.mouse.move(width - 1, 790);
          await page.evaluate(replay, { id, path: [] });
          await page.evaluate(() => document.fonts.ready);
          const info = await page
            .locator("main [role=checkbox]")
            .evaluateAll((nodes) =>
              nodes.map((n) => ({
                parent: n.hasAttribute("data-parent"),
                disabled: n.matches(
                  "[data-disabled],:disabled,[aria-disabled=true]",
                ),
              })),
            );
          const parents = info.flatMap((c, i) => (c.parent ? [i] : []));
          const path = info.map((_, i) => i);
          for (const p of parents) {
            const leaf = info.findLastIndex((c) => !c.parent);
            path.push(leaf, p, p, p, leaf, p, p, p);
          }
          if (parents.length > 1)
            path.push(4, 3, 3, 3, 1, 0, 0, 0, 2, 5, 0, 0, 0, 3, 3, 3);
          const route = verify(
            machine,
            await page.evaluate(replay, { id, path }),
            path,
          );
          if (theme === "dark" && width === 1024) {
            let seed = 456;
            const check = Array.from({ length: 256 }, () => {
              seed = (seed * 16807) % 2147483647;
              return seed % info.length;
            });
            verify(
              machine,
              await page.evaluate(replay, { id, path: check }),
              check,
            );
          }
          const otherWidth = width === 390 ? 640 : 490;
          for (const state of machine.views) {
            await page.mouse.move(width - 1, 790);
            const trace = await page.evaluate(replay, { id, path: state.path });
            verify(machine, trace, state.path);
            await settle(page);
            const view = await capture();
            await attachIcons(root, view);
            await page
              .locator("main")
              .evaluate((n, w) => (n.style.width = w + "px"), otherWidth);
            const other = await capture();
            await page.locator("main").evaluate((n) => (n.style.width = ""));
            geometry(view, other, [0, 0, width, 800], [0, 0, otherWidth, 800]);
            const controls = flat(view).filter((n) => n.slot === "checkbox");
            if (controls.some((c) => c.style.ring))
              throw Error("Focus leaked into resting paint");
            if (controls.length !== info.length)
              throw Error("Unexpected controls");
            controls.forEach((c, i) => {
              c.focusIndex = i;
              const mark = state.marks[i];
              if ((mark !== "false") !== (c.children.length === 1))
                throw Error("Unexpected indicator " + mark);
              if (c.children.length)
                c.children[0].slot = mark === "mixed" ? "Mixed" : "Check";
            });
            if (view.tag === "form")
              await captureSubmit(page, root, view, inspect, attachIcons);
            views.push(view);
          }
          const controls = page.locator("main [role=checkbox]");
          for (const [i, c] of info.entries()) {
            if (c.disabled) continue;
            await page.keyboard.press("Tab");
            await controls.nth(i).focus();
            await settle(page);
            const { style } = await controls.nth(i).evaluate(inspect);
            if (!style.ring) throw Error("Missing checkbox focus ring");
            const offset = style.ringOffset ?? 0;
            for (const view of views)
              flat(view).find((n) => n.focusIndex === i).style.keyRing = {
                color: style.ring.color,
                width: style.ring.width - offset,
                offset,
              };
          }
          rows[id] = {
            views,
            info,
            states: machine.states,
            marks: machine.views.map((v) => v.marks),
            path,
            route,
          };
        } catch (e) {
          throw Error(id + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["light", "dark"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/check-groups.json", JSON.stringify(result));
  writeCheckProbe(result);
  return result;
}

export function writeCheckProbe(result) {
  const cases = {};
  for (const [mode, examples] of Object.entries(result)) {
    const rows = (cases[mode] = {});
    for (const [name, g] of Object.entries(examples)) {
      const steps = [],
        seen = new Set([0]);
      let current = 0;
      function advance(index) {
        current = g.states[current].next[index];
        const v = g.states[current].view;
        steps.push({ index: index + 1, view: v + 1 });
        seen.add(v);
      }
      g.path.forEach(advance);
      // Walk from the actual hidden state to the closest unseen appearance.
      while (seen.size !== g.views.length) {
        const queue = [[current, []]],
          visited = new Set([current]);
        let found = false;
        for (const [state, path] of queue) {
          if (!seen.has(g.states[state].view)) {
            path.forEach(advance);
            found = true;
            break;
          }
          g.states[state].next.forEach((next, i) => {
            if (!visited.has(next)) {
              visited.add(next);
              queue.push([next, [...path, i]]);
            }
          });
        }
        if (!found) throw Error("Unreachable view from " + current);
      }
      rows[name] = {
        steps,
        disabled: g.info.map((c) => c.disabled),
        bounds: flat(g.views[0])
          .filter((n) => n.choice)
          .map((n) => n.bounds),
        marks: g.marks,
        submit: g.views.map(
          (v) => flat(v).find((n) => n.submit)?.submit.result ?? "",
        ),
      };
    }
  }
  writeFileSync(
    "dist/check-groups.luau",
    readFileSync("tests/check-groups.luau", "utf8").replace(
      "-- REFERENCE",
      () =>
        "local cases=game:GetService('HttpService'):JSONDecode([=[" +
        JSON.stringify(cases) +
        "]=])",
    ),
  );
}
