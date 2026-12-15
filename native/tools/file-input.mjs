import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { geometry } from "./tabs.mjs";

const id = "p-input-5";
// The two strings belong to Chromium's user-agent shadow tree. Read their
// actual localized text and bounds without replacing the upstream control.
async function labels(client) {
  const { root } = await client.send("DOM.getDocument", {
    depth: -1,
    pierce: true,
  });
  function find(n) {
    if (n.nodeName === "INPUT" && n.attributes.includes("file")) return n;
    for (const c of n.children ?? []) {
      const found = find(c);
      if (found) return found;
    }
  }
  const text = [];
  function walk(n) {
    if (n.nodeName === "#text") text.push(n);
    for (const child of [...(n.children ?? []), ...(n.shadowRoots ?? [])])
      walk(child);
  }
  walk(find(root));
  if (text.length !== 2) throw Error("Unexpected file control text");
  return Promise.all(
    text.map(async ({ nodeId, nodeValue }) => {
      const {
        model: {
          border: [x, y, r, , , , , b],
        },
      } = await client.send("DOM.getBoxModel", { nodeId });
      return { text: nodeValue, bounds: [x, y, r - x, b - y] };
    }),
  );
}
export async function captureFileInput(browser, faces, inventory, inspect) {
  const { code, css } = await browserBundle(
    [id],
    'const Demo=items["' +
      id +
      '"];createRoot(document.querySelector("main")).render(<Demo/>);',
  );
  const out = {};
  for (const theme of ["dark", "light"])
    for (const width of [390, 1024]) {
      const page = await browser.newPage({ viewport: { width, height: 720 } });
      try {
        const client = await page.context().newCDPSession(page);
        await page.setContent(documentHTML(theme, faces, css));
        await page.addScriptTag({ content: code });
        const input = page.locator("input[type=file]"),
          root = page.locator("main > *");
        await input.waitFor();
        await page.evaluate(() => document.fonts.ready);
        async function read(w) {
          await page
            .locator("main")
            .evaluate((n, w) => (n.style.width = w + "px"), w);
          await settle(page);
          const base = await root.evaluate(inspect),
            control = base.children[0];
          const [button, value] = await labels(client);
          await input.evaluate((n) => {
            const s = getComputedStyle(n, "::file-selector-button"),
              span = document.createElement("span");
            for (const k of [
              "color",
              "font-size",
              "font-weight",
              "line-height",
            ])
              span.style.setProperty(k, s.getPropertyValue(k));
            span.textContent = "x";
            n.after(span);
          });
          const proxy = page.locator("input + span"),
            caption = await proxy.evaluate(inspect);
          await proxy.evaluate((n) => n.remove());
          const name = structuredClone(control);
          delete name.style.editor;
          Object.assign(caption, button);
          Object.assign(name, value, { tag: "span", slot: "filename" });
          for (const n of [caption, name]) {
            n.style.width = n.bounds[2];
            n.style.height = n.bounds[3];
            n.style.x = n.style.pr = 0;
          }
          name.bounds[2] =
            control.bounds[0] +
            control.bounds[2] -
            control.style.pr -
            value.bounds[0];
          base.children = [caption, name];
          return base;
        }
        const base = await read(320),
          small = await read(256);
        geometry(base, small, [0, 0, 320, 720], [0, 0, 256, 720]);
        await input.setInputFiles({
          name: "sample.txt",
          mimeType: "text/plain",
          buffer: Buffer.alloc(0),
        });
        if ((await labels(client))[1].text !== "sample.txt")
          throw Error("Unexpected selected filename");
        out[theme + (width === 390 ? "compact" : "wide")] = { [id]: { base } };
      } finally {
        await page.close();
      }
    }
  writeFileSync("dist/file-input.json", JSON.stringify(out));
  return out;
}
