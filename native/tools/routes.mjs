import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { app } from "./registry.mjs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";
import { captureSelects } from "./selects.mjs";

// Use the numeric props from the pinned particle preview, including the total
// that drives the Select's labels. Fail if upstream switches to dynamic props.
export function previewProps() {
  const file = app + "/app/particles/particle-card.tsx";
  const ast = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const props = ts.forEachChild(ast, function visit(n) {
    if (
      ts.isJsxSelfClosingElement(n) &&
      n.tagName.getText(ast) === "Component"
    ) {
      const values = {};
      for (const a of n.attributes.properties) {
        if (
          !ts.isJsxAttribute(a) ||
          !a.initializer ||
          !ts.isJsxExpression(a.initializer) ||
          !a.initializer.expression ||
          !ts.isNumericLiteral(a.initializer.expression)
        )
          throw Error("Unsupported preview prop");
        values[a.name.getText(ast)] = Number(a.initializer.expression.text);
      }
      return values;
    }
    return ts.forEachChild(n, visit);
  });
  if (!props?.currentPage || !props.totalPages || !props.totalResults)
    throw Error("Missing preview pagination props");
  return props;
}
const flat = (n) => [n, ...n.children.flatMap(flat)];
function prepare(node, opacity = 1) {
  node.style.opacity =
    node.tag === "#text" ? opacity : opacity * node.style.opacity;
  node.children = node.children.filter(
    (n) => !n.screenReaderOnly && n.tag !== "input",
  );
  for (const child of node.children) prepare(child, node.style.opacity);
  return node;
}
export async function captureRoutes(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
) {
  const ids = Object.keys(inventory.examples).filter((n) =>
    /^p-(navigation|pagination)-\d+$/.test(n),
  );
  const props = previewProps();
  const embedded = ids.filter((id) =>
    inventory.examples[id].components.includes("select"),
  );
  const selects = await captureSelects(
    browser,
    faces,
    inventory,
    inspect,
    (el, n) => attachIcons(el, n, "svg:visible"),
    embedded,
    props,
  );
  const { code, css } = await browserBundle(
    ids,
    `
 import {flushSync} from "react-dom";
 const root=createRoot(document.querySelector("main"));
 let key=0;
 window.show=({id,props})=>{const Demo=items[id];flushSync(()=>root.render(<Demo key={++key} {...props}/>))};
 `,
  );
  const out = {};
  async function mode(theme, width) {
    const key = theme + (width === 390 ? "compact" : "wide");
    const result = (out[key] = {});
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    try {
      page.setDefaultTimeout(4000);
      await page.setContent(
        documentHTML(theme, faces, css + "main{width:512px}"),
      );
      await page.addScriptTag({ content: code });
      await page.evaluate(() =>
        document.addEventListener(
          "click",
          (e) => {
            if (e.target.closest("a")) e.preventDefault();
          },
          true,
        ),
      );
      const main = page.locator("main"),
        root = page.locator("main > *");
      const links = main.locator("a,button:not([data-slot=select-trigger])");
      const active = () =>
        links.evaluateAll((ns) =>
          ns.findIndex((n) => n.getAttribute("aria-current") === "page"),
        );
      const clear = async () => {
        await page.mouse.move(2, 800);
        await settle(page);
      };
      async function read(w) {
        await main.evaluate((el, w) => (el.style.width = w + "px"), w);
        await settle(page);
        const tree = prepare(await root.evaluate(inspect));
        const box = await main.boundingBox();
        return [tree, [box.x, box.y, box.width, box.height]];
      }
      for (const id of ids)
        try {
          const show = async (currentPage = props.currentPage) => {
            await clear();
            await page.evaluate(
              async (data) => {
                window.show(data);
                await document.fonts.ready;
              },
              { id, props: { ...props, currentPage } },
            );
            await settle(page);
          };
          await show();
          const nav = id.startsWith("p-navigation-");
          const select = selects[key][id];
          const hrefs = () =>
            links.evaluateAll((ns) =>
              ns.map((n) => n.getAttribute("href") ?? ""),
            );
          const routes = await hrefs();
          const paged = routes.some((h) => h.startsWith("#/page/"));
          const count = nav
            ? routes.length
            : select || paged
              ? props.totalPages
              : 1;
          const initial = nav
            ? await active()
            : count === 1
              ? 0
              : props.currentPage - 1;
          if (initial < 0 || !routes.length)
            throw Error("Missing initial state");
          const group = (result[id] = {
            views: [],
            steps: [],
            initial,
            select,
            props,
          });
          const trigger = main.locator("[data-slot=select-trigger]");
          const range = () =>
            trigger.locator("[data-slot=select-value]").textContent();
          for (let i = 0; i < count; i++) {
            if (nav) {
              await links.nth(i).click();
              await clear();
              if ((await active()) !== i) throw Error("Current link mismatch");
            } else if (count > 1) await show(i + 1);
            if (select && (await range()) !== select.rows[i].label)
              throw Error("Range mismatch");
            const [small, narrow] = await read(400),
              [view, wide] = await read(512);
            geometry(view, small, wide, narrow);
            await attachIcons(root, view, "svg:visible");
            const targets = flat(view).filter(
              (n) =>
                n.tag === "a" ||
                (n.tag === "button" && n.slot !== "select-trigger"),
            );
            if (targets.length !== routes.length)
              throw Error("Target count changed");
            const addresses = await hrefs();
            const actions = [];
            for (const [j, n] of targets.entries()) {
              const link = links.nth(j);
              let to = i;
              if (!n.disabled) {
                await link.hover();
                await settle(page);
                n.hover = prepare(await link.evaluate(inspect));
                if (nav) to = j;
                else if (select) {
                  await link.click();
                  await settle(page);
                  const label = await range();
                  to = select.rows.findIndex((n) => n.label === label);
                  if (to < 0 || Math.abs(i - to) !== 1)
                    throw Error("Range action failed");
                  await show(i + 1);
                } else if (paged) {
                  const match = addresses[j].match(/^#\/page\/(\d+)$/);
                  if (!match) throw Error("Unresolved page link");
                  to = Number(match[1]) - 1;
                } else if (addresses[j] !== "#")
                  throw Error("Unresolved route");
              } else n.hover = structuredClone(n);
              n.route = j;
              actions.push({ to, href: addresses[j] });
            }
            if (select)
              flat(view).find((n) => n.slot === "select-trigger").controlled =
                true;
            group.steps.push(actions);
            group.views.push(view);
            await clear();
          }
        } catch (e) {
          throw Error(id + " " + key + " " + e.stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["dark", "light"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/routes.json", JSON.stringify(out));
  return out;
}
