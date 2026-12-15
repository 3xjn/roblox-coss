import { visualGrids } from "./visual-grids.mjs";
import { createHash } from "node:crypto";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { browserBundle, documentHTML, fonts } from "./browser.mjs";
import { previewProps } from "./routes.mjs";
import { source } from "./registry.mjs";
const mode = process.argv[2] ?? "darkwide";
// Keep Studio captures serial and preserve per-mode artifacts on failures.
if (mode === "all") {
  for (const variant of [
    "darkwide",
    "lightwide",
    "darkcompact",
    "lightcompact",
  ]) {
    try {
      const output = execFileSync(
        process.execPath,
        [process.argv[1], variant, ...process.argv.slice(3)],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
      );
      console.log(output.trim().split("\n").at(-1));
    } catch (error) {
      console.error(
        variant,
        error.stderr?.toString().slice(-1200) || error.message,
      );
      process.exitCode = 1;
    }
  }
  process.exit();
}
if (!/^(dark|light)(wide|compact)$/.test(mode))
  throw Error("Expected darkwide, darkcompact, lightwide or lightcompact");
const calendars = ["calendars", "calendar-pages", "date-pickers"].includes(
  process.argv[3],
);
const folds = process.argv[3] === "folds";
const tableIds = new Map([
  ["tables", [1, 5]],
  ["table-frames", [2, 7]],
  ["table-selection", [3, 6]],
]).get(process.argv[3]);
const content =
  tableIds ||
  ["alerts", "frames", "content", "folds", "scroll"].includes(process.argv[3])
    ? JSON.parse(readFileSync("dist/content.json"))[mode]
    : undefined;
const gauges = process.argv[3] === "gauges";
const sliders = ["sliders", "slider-extra"].includes(process.argv[3]);
const checks =
  process.argv[3] === "checks"
    ? JSON.parse(readFileSync("dist/check-groups.json"))[mode]
    : undefined;
const replay = process.argv[3] === "group-states";
const groups = replay || process.argv[3] === "groups";
const radios = process.argv[3] === "radios";
const binary = process.argv[3] === "binary";
const accordion = process.argv[3] === "accordion";
const joined = [
  "input-menus",
  "joined",
  "picker-groups",
  "menus",
  "breadcrumbs",
  "breadcrumb-wrap",
].includes(process.argv[3]);
const numbers = process.argv[3] === "numbers";
const otp = process.argv[3] === "otp";
const flights = ["flights", "flight-card"].includes(process.argv[3]);
const routes = flights || process.argv[3] === "routes";
const skeletons = process.argv[3] === "skeletons";
const avatars = ["avatars", "avatar-groups"].includes(process.argv[3]);
const actions =
  skeletons || avatars || process.argv[3] === "actions"
    ? JSON.parse(readFileSync("dist/actions.json"))[mode]
    : undefined;
const cards = ["cards", "card-frames", "card-panels", "card-logins"].includes(
  process.argv[3],
);
const wrappers = process.argv[3] === "field-controls";
const fields =
  cards ||
  !!actions ||
  wrappers ||
  flights ||
  [
    "routes",
    "input-menus",
    "joined",
    "picker-groups",
    "menus",
    "breadcrumbs",
    "breadcrumb-wrap",
    "numbers",
    "otp",
    "mixed",
    "fields",
    "inputs",
    "textareas",
    "input-groups",
    "passwords",
    "composers",
    "field-states",
  ].includes(process.argv[3]);
const requested = new Set(process.argv.slice(4));
const mixed = process.argv[3] === "mixed";
const names = Object.keys(
  (mixed
    ? JSON.parse(readFileSync("dist/coverage.json")).examples
    : undefined) ??
    (calendars
      ? JSON.parse(readFileSync("dist/calendars.json"))[mode]
      : undefined) ??
    (cards ? JSON.parse(readFileSync("dist/cards.json"))[mode] : undefined) ??
    actions ??
    (wrappers ? source().examples : undefined) ??
    content ??
    checks ??
    (radios
      ? JSON.parse(readFileSync("dist/radios.json"))[mode]
      : binary
        ? JSON.parse(readFileSync("dist/binary.json"))[mode]
        : fields
          ? JSON.parse(
              readFileSync(
                routes
                  ? flights
                    ? "dist/flights.json"
                    : "dist/routes.json"
                  : joined
                    ? "dist/joined.json"
                    : numbers
                      ? "dist/numbers.json"
                      : otp
                        ? "dist/otp.json"
                        : "dist/fields.json",
              ),
            )[mode]
          : source().examples),
)
  .filter((n) =>
    calendars
      ? process.argv[3] === "date-pickers"
        ? n.startsWith("p-date-picker-")
        : n.startsWith("p-calendar-") &&
          (process.argv[3] === "calendar-pages") ===
            /^p-calendar-2[234]$/.test(n)
      : content
        ? folds
          ? content[n][0].fold
          : content[n][0].fold
            ? false
            : process.argv[3] === "alerts"
              ? n.startsWith("p-alert-")
              : process.argv[3] === "frames"
                ? n.startsWith("p-frame-")
                : process.argv[3] === "scroll"
                  ? n.startsWith("p-scroll-area-")
                  : tableIds
                    ? tableIds.some((i) => n === "p-table-" + i)
                    : !/^p-(frame|alert|scroll-area|table)-/.test(n)
        : gauges
          ? /^p-(meter|progress)-\d+$/.test(n)
          : sliders
            ? /^p-slider-\d+$/.test(n) &&
              Number(n.split("-").at(-1)) <= 16 ===
                (process.argv[3] === "sliders")
            : fields
              ? {
                  actions: /^p-(?!avatar-|skeleton-)/,
                  skeletons: /^p-skeleton-/,
                  avatars: /^p-avatar-([1-9]|1[0-2])$/,
                  "avatar-groups": /^p-avatar-(1[3-9]|2[01])$/,
                  cards: /^p-card-(1|4|5)$/,
                  "card-logins": /^p-card-[23]$/,
                  "card-frames": /^p-card-[678]$/,
                  "card-panels": /^p-card-(9|10|11)$/,
                  "field-controls": /^p-field-(7|8|9|1[1-7])$/,
                  mixed:
                    /^p-(toolbar-1|drawer-1[34]|group-23|input-5|composer-13)$/,
                  composers: /^p-composer-/,
                  // An explicit subset can compare any mixed set of compiled editors.
                  fields: requested.size ? /^p-/ : /^p-(field(set)?|form)-/,
                  otp: /^p-otp-field-/,
                  flights: /^p-table-4$/,
                  "flight-card": /^p-table-8$/,
                  routes: /^p-(navigation|pagination)-/,
                  "input-menus": /^p-input-/,
                  joined: /^p-(group-(?!(14|15|18|19)$)|popover-[34]$)/,
                  "picker-groups": /^p-group-(14|15|18|19)$/,
                  breadcrumbs: /^p-breadcrumb-/,
                  "breadcrumb-wrap": /^p-breadcrumb-/,
                  menus: /^p-(context-)?menu-/,
                  numbers: /^p-(number-field-\d+|input-group-6)$/,
                  inputs: /^p-input-\d/,
                  textareas: /^p-textarea-/,
                  "input-groups": /^p-input-group-(?!26$)/,
                  passwords: /^p-input-(9|group-26)$/,
                  "field-states":
                    /^p-(field-[46]|input-group-(19|23)|textarea-12|group-(2|12))$/,
                }[process.argv[3]].test(n)
              : checks || radios || binary
                ? !n.startsWith("p-field-")
                : (groups
                    ? /^p-toggle-group-\d+$/
                    : accordion
                      ? /^p-accordion-\d+$/
                      : /^p-tabs-\d+$/
                  ).test(n),
  )
  .filter((name) => !requested.size || requested.has(name))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
if (!names.length || (requested.size && names.length !== requested.size))
  throw Error(
    "Missing examples in grid: " +
      [...requested].filter((id) => !names.includes(id)).join(", "),
  );
const captures = replay
  ? JSON.parse(readFileSync("dist/toggle-groups.json"))[mode]
  : undefined;
const cells = folds
  ? [false, true].flatMap((expanded) =>
      names.map((name) => {
        const view = content[name].at(-1);
        const panel = view.foldPanel.style.height;
        return {
          name,
          key: name + (expanded ? "-open" : "-closed"),
          expanded,
          panel,
          height: view.style.height - (expanded ? 0 : panel),
        };
      }),
    )
  : checks
    ? [0, 1].flatMap((pass) =>
        names.map((name) => {
          const g = checks[name];
          const index = g.info.findLastIndex((c) => !c.disabled && !c.parent);
          const path = pass ? [index] : [];
          const state = pass ? g.states[0].next[index] : 0;
          return {
            name,
            key: name + "-" + pass,
            path,
            marks: g.marks[g.states[state].view],
          };
        }),
      )
    : names.flatMap((name) =>
        captures
          ? captures[name].states.map(({ path, pressed }, index) => ({
              name,
              key: name + "-" + index,
              path,
              pressed,
              paint: captures[name].views[index].children
                .filter((n) => n.choice)
                .map((n) => 1 - (n.style.bg[3] * n.style.opacity) / 255),
            }))
          : [{ name, key: name }],
      );
const ids = cells.map((c) => c.key);
if (!ids.length || new Set(ids).size !== ids.length)
  throw Error("Expected a non-empty grid of unique cases");
const grids = visualGrids(mode);
const gridName = process.argv[3] ?? "tabs";
if (!Object.hasOwn(grids, gridName)) throw Error("Unknown grid " + gridName);
const [width, height, columns, folder] = grids[gridName];
const left = 184,
  top = replay || checks || folds ? 66 : 4;
const viewport = mode.endsWith("compact") ? 390 : 1024;
const rows = Math.ceil(ids.length / columns);
const out =
  "dist/" +
  folder +
  "/" +
  mode +
  (requested.size
    ? "/subset-" +
      createHash("sha256")
        .update(JSON.stringify(names))
        .digest("hex")
        .slice(0, 16)
    : "");
mkdirSync(out, { recursive: true });
const test = readFileSync("tests/tab-grid.luau", "utf8").replace(
  "-- SETTINGS",
  `local mode,w,h,columns,left,top,viewport="${mode}",${width},${height},${columns},${left},${top},${viewport}\nlocal calendars=${calendars}\nlocal cards=${cards}\nlocal skeletons=${skeletons}\nlocal avatars=${avatars}\nlocal actions=${!!actions}\nlocal mixed=${mixed}\nlocal wrappers=${wrappers}\nlocal flights=${flights}\nlocal routes=${routes}\nlocal joined=${joined}\nlocal numbers=${numbers}\nlocal otp=${otp}\nlocal content=${!!content}\nlocal gauges=${gauges}\nlocal sliders=${sliders}\nlocal checks=${!!checks}\nlocal radios=${radios}\nlocal fields,accordion,rows,binary,groups=${fields},${accordion},${rows},${binary},${groups}\nlocal cells=game:GetService("HttpService"):JSONDecode([=[${JSON.stringify(cells)}]=])`,
);
// Some Studio builds keep the native window height even when a larger
// viewport is requested. Capture tall calendars in unscaled vertical slices.
// Interactive replay needs the clicked controls in the viewport. Static
// grids can exceed the Studio window, including the full actions matrix.
const sliceHeight =
  replay || checks || folds ? rows * height : Math.min(640, rows * height);
const slices = [];
for (let y = 0; y < height * rows; y += sliceHeight) {
  const path =
    out +
    (sliceHeight === rows * height ? "/native.png" : "/native-" + y + ".png");
  slices.push(path);
  console.log(
    execFileSync(
      "stud",
      [
        "exec",
        "-p",
        "dist/native.rbxlx",
        "--play",
        "--timeout",
        "75s",
        "--snap",
        path,
        "-",
      ],
      {
        input:
          "local sliceY,sliceHeight=" +
          y +
          "," +
          Math.min(sliceHeight, rows * height - y) +
          "\n" +
          test,
        encoding: "utf8",
        timeout: 90000,
      },
    ),
  );
}
const { code, css } = await browserBundle(
  names,
  `
const examples=${JSON.stringify(cells)}.map(({name,key})=>{const Demo=items[name];return <div key={key}><Demo {...${JSON.stringify(routes && !flights ? previewProps() : {})}}/></div>});
createRoot(document.querySelector("main")).render(examples);`,
);
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL ?? "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: viewport, height: 800 },
  });
  if (calendars)
    await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
  if (actions && !avatars)
    await page.route("https://images.unsplash.com/**", (r) => r.abort());
  const grid = `main{display:grid;grid-template-columns:repeat(${columns},${width}px);grid-auto-rows:${height}px;width:${width * columns}px}`;
  await page.setContent(
    documentHTML(
      mode.startsWith("dark") ? "dark" : "light",
      await fonts(),
      css +
        grid +
        (calendars
          ? "main>div{display:flex;flex-direction:column;align-items:flex-start}"
          : actions
            ? "main>div{padding:4px 12px;display:flex;flex-direction:column;align-items:flex-start}"
            : content || sliders || gauges
              ? "main>div{padding:20px}"
              : binary
                ? "main>div>:first-child{vertical-align:top}"
                : fields
                  ? "main>div{padding:4px 12px}"
                  : ""),
    ),
  );
  await page.mouse.move(1, 750);
  // The price example generates mock prices on mount. Match the Studio fixture.
  if (names.includes("p-calendar-24"))
    await page.evaluate(() => {
      Math.random = () => 0.5;
    });
  await page.addScriptTag({ content: code });
  await page.waitForFunction(
    ([n, selector]) => document.querySelectorAll(selector).length === n,
    [
      ids.length,
      calendars || content || checks || sliders || gauges
        ? "main>div"
        : radios
          ? "main [role=radiogroup]"
          : groups
            ? "[data-slot=toggle-group]"
            : binary
              ? "main>div"
              : accordion
                ? "[data-slot=accordion]"
                : fields
                  ? "main>div"
                  : "[data-slot=tab-indicator]",
    ],
  );
  if (avatars) {
    const count = names.reduce((sum, id) => {
      function images(n) {
        return (
          Number(!!n.photo) +
          n.children.reduce((total, c) => total + images(c), 0)
        );
      }
      return sum + images(actions[id].views[0]);
    }, 0);
    await page.waitForFunction((n) => document.images.length === n, count);
    await page.evaluate(() =>
      Promise.all([...document.images].map((img) => img.decode())),
    );
  }
  if (folds)
    await page.evaluate((cells) => {
      const hosts = document.querySelectorAll("main>div");
      cells.forEach((cell, i) => {
        if (cell.expanded)
          hosts[i].querySelector("[data-slot=collapsible-trigger]").click();
      });
    }, cells);
  if (checks)
    await page.evaluate(async (cells) => {
      const hosts = document.querySelectorAll("main>div");
      for (const [i, c] of cells.entries()) {
        for (const index of c.path) {
          hosts[i].querySelectorAll("label")[index].click();
          await Promise.resolve();
        }
        const marks = [...hosts[i].querySelectorAll("[role=checkbox]")].map(
          (n) => n.getAttribute("aria-checked"),
        );
        if (marks.join() !== c.marks.join())
          throw Error("Checkbox state mismatch " + c.key);
      }
      document.activeElement?.blur();
    }, cells);
  if (replay)
    await page.evaluate(async (cells) => {
      const groups = document.querySelectorAll("main [data-slot=toggle-group]");
      for (const [i, { path, pressed }] of cells.entries()) {
        const buttons = groups[i].querySelectorAll("button");
        for (const j of path) {
          buttons[j].click();
          await Promise.resolve();
        }
        if (
          [...buttons].some(
            (b, j) =>
              (b.getAttribute("aria-pressed") === "true") !== pressed[j],
          )
        )
          throw Error("Browser state mismatch " + i);
      }
    }, cells);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  if (folds)
    await page.evaluate((cells) => {
      const hosts = document.querySelectorAll("main>div");
      cells.forEach((c, i) => {
        if (hosts[i].firstElementChild.offsetHeight !== c.height)
          throw Error("Browser fold state mismatch " + c.key);
      });
    }, cells);
  const reference = await page.screenshot({
    fullPage: true,
    path: out + "/browser.png",
  });
  if (slices.length > 1) {
    const png = await page.evaluate(
      async ({ images, left, top, width, height, step }) => {
        const canvas = document.createElement("canvas");
        canvas.width = left + width;
        canvas.height = top + height;
        const ctx = canvas.getContext("2d");
        for (const [i, data] of images.entries()) {
          const image = new Image();
          image.src = "data:image/png;base64," + data;
          await image.decode();
          const dy = i * step,
            h = Math.min(step, height - dy);
          if (image.width < canvas.width || image.height < top + h)
            throw Error("Truncated native slice");
          ctx.drawImage(
            image,
            0,
            top,
            canvas.width,
            h,
            0,
            top + dy,
            canvas.width,
            h,
          );
        }
        return canvas.toDataURL().split(",")[1];
      },
      {
        images: slices.map((path) => readFileSync(path).toString("base64")),
        left,
        top,
        width: width * columns,
        height: height * rows,
        step: sliceHeight,
      },
    );
    writeFileSync(out + "/native.png", Buffer.from(png, "base64"));
  }
  const result = await page.evaluate(
    async ({ images, ids, width, height, left, top, columns, rows }) => {
      const canvas = document.createElement("canvas");
      canvas.width = columns * width;
      canvas.height = rows * height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const data = [];
      for (const [i, src] of images.entries()) {
        const img = new Image();
        img.src = "data:image/png;base64," + src;
        await img.decode();
        const dx = i ? left : 0,
          dy = i ? top : 0;
        if (img.width < canvas.width + dx || img.height < canvas.height + dy)
          throw Error("Truncated grid");
        ctx.drawImage(img, -dx, -dy);
        data.push(ctx.getImageData(0, 0, canvas.width, canvas.height).data);
      }
      const diff = ctx.createImageData(canvas.width, canvas.height);
      const report = Object.fromEntries(
        ids.map((n) => [n, { changed: 0, over10: 0, peak: 0, absoluteRgb: 0 }]),
      );
      for (let y = 0; y < canvas.height; y++)
        for (let x = 0; x < canvas.width; x++) {
          const offset = (y * canvas.width + x) * 4;
          const stats =
            report[
              ids[Math.floor(y / height) * columns + Math.floor(x / width)]
            ];
          if (!stats) continue;
          let delta = 0;
          for (let k = 0; k < 3; k++) {
            const channel = Math.abs(data[0][offset + k] - data[1][offset + k]);
            stats.absoluteRgb += channel;
            delta = Math.max(delta, channel);
          }
          if (delta) stats.changed++;
          if (delta > 10) stats.over10++;
          stats.peak = Math.max(stats.peak, delta);
          diff.data.set([Math.min(255, delta * 3), delta, delta, 255], offset);
        }
      ctx.putImageData(diff, 0, 0);
      return { report, png: canvas.toDataURL().split(",")[1] };
    },
    {
      ids,
      width,
      height,
      columns,
      rows,
      left,
      top,
      images: [
        reference.toString("base64"),
        readFileSync(out + "/native.png").toString("base64"),
      ],
    },
  );
  writeFileSync(out + "/diff.png", Buffer.from(result.png, "base64"));
  writeFileSync(out + "/report.json", JSON.stringify(result.report, null, 2));
  writeFileSync(
    out + "/cases.json",
    JSON.stringify(Object.fromEntries(cells.map((c) => [c.key, c.name]))),
  );
  const diffs = Object.entries(result.report).sort(
    (a, b) => b[1].over10 - a[1].over10,
  );
  console.log(
    JSON.stringify({
      out,
      cases: diffs.length,
      exact: diffs.filter(([, d]) => !d.changed).length,
      largestDifferenceOver10: diffs[0],
    }),
  );
} finally {
  await browser.close();
}
