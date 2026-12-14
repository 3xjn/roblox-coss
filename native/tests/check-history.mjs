// Exercise every edge of each compiled machine in a real browser. A route
// may include older edges to reach the next untested click. Remount from
// the initial state when a history is unreachable from the current state.
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { documentHTML, fonts } from "../tools/browser.mjs";
import { checkboxBundle, replay, verify } from "../tools/check-groups.mjs";

function* routes(states) {
  const pending = states.map((s) => new Set(s.next.keys()));
  let remaining = pending.reduce((n, set) => n + set.size, 0);
  while (remaining) {
    let state = 0;
    const path = [];
    while (remaining && path.length < 512) {
      const queue = [[state, []]],
        visited = new Set([state]);
      let found = false;
      for (const [i, steps] of queue) {
        if (pending[i].size) {
          const click = pending[i].values().next().value;
          path.push(...steps, click);
          pending[i].delete(click);
          state = states[i].next[click];
          remaining--;
          found = true;
          break;
        }
        states[i].next.forEach((j, k) => {
          if (!visited.has(j)) {
            visited.add(j);
            queue.push([j, [...steps, k]]);
          }
        });
      }
      if (!found) break;
    }
    if (!path.length) throw Error("Unreachable checkbox transition");
    yield path;
  }
}
const { darkwide: groups } = JSON.parse(readFileSync("dist/check-groups.json"));
const { code, css } = await checkboxBundle(Object.keys(groups));
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 800 },
  });
  await page.setContent(documentHTML("dark", await fonts(), css));
  await page.addScriptTag({ content: code });
  for (const [id, g] of Object.entries(groups)) {
    let clicks = 0;
    const machine = {
      states: g.states,
      views: g.marks.map((marks) => ({ marks })),
    };
    for (const path of routes(g.states)) {
      verify(machine, await page.evaluate(replay, { id, path }), path);
      clicks += path.length;
    }
    console.log(id, { clicks, edges: g.states.length * g.info.length });
  }
} finally {
  await browser.close();
}
