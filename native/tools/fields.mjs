import { writeFileSync } from "node:fs";
import { browserBundle, documentHTML } from "./browser.mjs";
import { geometry, settle } from "./tabs.mjs";

// One native editor, optionally nested in a labelled group. No file picker,
// submission, additional controls, custom handlers or controlled state yet.
export async function captureFields(browser, faces, inventory, inspect) {
  const names = Object.keys(inventory.examples).filter(
    (n) =>
      /^p-(input|textarea)-\d+$/.test(n) && inventory.examples[n].singleEditor,
  );
  const { code, css } = await browserBundle(
    names,
    `
 import {flushSync} from 'react-dom';
 const root=createRoot(document.querySelector("main"));
 window.show=id=>{const Item=items[id];flushSync(()=>root.render(<Item key={id}/>))};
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
      const box = page.locator("main input,main textarea");
      for (const id of names) {
        await page.evaluate(async (id) => {
          window.show(id);
          await document.fonts.ready;
        }, id);
        if (
          (await box.count()) !== 1 ||
          (await page.locator("main button,main a").count())
        )
          throw Error("Unexpected field controls " + id);
        const views = [];
        for (const focus of [false, true]) {
          if (focus) await box.focus();
          await settle(page);
          const view = await root.evaluate(inspect);
          await page.evaluate(
            () => (document.querySelector("main").style.width = "220px"),
          );
          const other = await root.evaluate(inspect);
          await page.evaluate(
            () => (document.querySelector("main").style.width = ""),
          );
          geometry(view, other, [0, 0, width, 800], [0, 0, 220, 800]);
          function prepare(n, opacity) {
            const s = n.style;
            s.opacity *= opacity;
            if (s.editor) n.text = "";
            n.children.forEach((child) => prepare(child, s.opacity));
          }
          prepare(view, 1);
          views.push(view);
        }
        rows[id] = { views };
      }
    } finally {
      await page.close();
    }
  }
  await Promise.all(
    ["light", "dark"].flatMap((t) => [390, 1024].map((w) => mode(t, w))),
  );
  writeFileSync("dist/fields.json", JSON.stringify(result));
  return result;
}
