import { resolve } from "node:path";
import { build } from "esbuild";
import { registry } from "./registry.mjs";

// Evaluate only the state transitions at build time. The Particle and Base UI
// parent hook run unchanged. Browser rendering supplies every visual property.
// Values here are sets: callbacks in the pinned particles test membership and
// length, and native form submission uses DOM order.
export async function checkMachine(id) {
  const entry = registry.replaceAll("\\", "/") + "/particles/" + id + ".tsx";
  const { outputFiles } = await build({
    entryPoints: ["tools/check-evaluator.mjs"],
    alias: { particle: entry },
    tsconfigRaw: { compilerOptions: { jsx: "react-jsx" } },
    bundle: true,
    jsx: "automatic",
    format: "esm",
    write: false,
    plugins: [
      {
        name: "state-only",
        setup(api) {
          api.onResolve(
            {
              filter:
                /^(react$|react\/jsx-runtime|@base-ui\/utils\/|@\/registry\/default\/ui\/)/,
            },
            () => ({ path: resolve("tools/check-hooks.mjs") }),
          );
        },
      },
    ],
  });
  const { run } = await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  );
  const queue = [],
    known = new Map(),
    classes = new Map(),
    views = [];
  function add(cells, path) {
    const key = JSON.stringify(cells);
    if (!known.has(key)) {
      if (queue.length >= 50000) throw Error("Unbounded checkbox state " + id);
      known.set(key, queue.length);
      queue.push({ cells, path });
    }
    return known.get(key);
  }
  add(run([]).state, []);
  for (const row of queue) {
    const { marks } = run(row.cells);
    const key = marks.join(",");
    if (!classes.has(key)) {
      classes.set(key, views.length);
      views.push({ marks, path: row.path });
    }
    row.view = classes.get(key);
    row.next = marks.map((_, i) =>
      add(run(row.cells, i).state, [...row.path, i]),
    );
  }
  // Merge histories only if every subsequent click remains indistinguishable.
  let labels = queue.map((r) => r.view),
    count = classes.size;
  for (;;) {
    const partitions = new Map();
    const next = queue.map((r) => {
      const signature = [r.view, ...r.next.map((i) => labels[i])].join(",");
      if (!partitions.has(signature))
        partitions.set(signature, partitions.size);
      return partitions.get(signature);
    });
    labels = next;
    if (count === partitions.size) break;
    count = partitions.size;
  }
  const states = [];
  queue.forEach(
    (row, i) =>
      (states[labels[i]] ??= {
        view: row.view,
        next: row.next.map((j) => labels[j]),
      }),
  );
  return { views, states };
}
