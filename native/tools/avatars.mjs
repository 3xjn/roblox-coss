import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { geometry } from "./tabs.mjs";
import { readTip } from "./tips.mjs";

import pins from "./avatar-assets.json" with { type: "json" };
const photos = new Map();
const hash = (b) => createHash("sha256").update(b).digest("hex");
async function photo(url) {
  if (
    !/^https:\/\/images\.unsplash\.com\/photo-[\da-f-]+\?w=\d+&h=\d+&dpr=2&q=80$/.test(
      url,
    )
  )
    throw Error("Unsupported avatar source " + url);
  if (!photos.has(url))
    photos.set(
      url,
      (async () => {
        const path = "dist/avatar-assets/" + hash(url);
        let bytes;
        if (existsSync(path)) bytes = readFileSync(path);
        else {
          const response = await fetch(url, {
            redirect: "error",
            signal: AbortSignal.timeout(15000),
          });
          if (
            !response.ok ||
            !response.headers.get("content-type").startsWith("image/")
          )
            throw Error("Avatar download failed " + url);
          bytes = Buffer.from(await response.arrayBuffer());
        }
        const digest = hash(bytes);
        if (pins[url] !== digest) throw Error("Avatar source changed " + url);
        if (!existsSync(path)) writeFileSync(path, bytes);
        return { bytes, digest };
      })(),
    );
  return photos.get(url);
}

const flat = (n) => [n, ...n.children.flatMap(flat)];
// Measure the real image and fallback branches separately. Only the original
// photo pixels are embedded. Coss layout, masks, badges and text stay native.
export async function captureAvatars(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
  out,
) {
  const ids = Object.keys(inventory.examples).filter((id) =>
    /^p-avatar-\d+$/.test(id),
  );
  if (!ids.length) return;
  mkdirSync("dist/avatar-assets", { recursive: true });
  const { code, css } = await browserBundle(
    ids,
    `
  import {flushSync} from "react-dom";
  const root=createRoot(document.querySelector("main"));
  const ImageCtor=window.Image;
  window.Image=class extends ImageCtor {constructor(...args){super(...args);window.loads.push(this)} set src(v){super.src=window.failed&&v.startsWith("https:")?"data:,":v} get src(){return super.src}};
  window.show=(id,key)=>{window.failed=id!==key;window.loads=[];const Demo=items[id];flushSync(()=>root.render(<Demo key={key}/>))};
 `,
  );
  async function mode(key) {
    const page = await browser.newPage({
      viewport: { width: key.endsWith("compact") ? 390 : 1024, height: 700 },
    });
    let fallback = false,
      error;
    try {
      page.setDefaultTimeout(4000);
      await page.route("https://images.unsplash.com/**", async (r) => {
        if (fallback) return r.abort();
        try {
          const { bytes } = await photo(r.request().url());
          await r.fulfill({ body: bytes, contentType: "image/jpeg" });
        } catch (e) {
          error = e;
          await r.abort();
        }
      });
      await page.setContent(
        documentHTML(
          key.startsWith("dark") ? "dark" : "light",
          faces,
          css +
            "main{width:256px;display:flex;align-items:flex-start;flex-direction:column}",
        ),
      );
      await page.addScriptTag({ content: code });
      const main = page.locator("main");
      for (const id of ids)
        try {
          await page.mouse.move(365, 610);
          fallback = false;
          const count = await page.evaluate(async (id) => {
            window.show(id, id);
            await Promise.all(window.loads.map((img) => img.decode()));
            return window.loads.length;
          }, id);
          if (count)
            await page.waitForFunction(
              (count) => document.querySelectorAll("main img").length === count,
              count,
            );
          const images = await main.locator("img").evaluateAll((imgs) =>
            imgs.map((img) => {
              const style = getComputedStyle(img);
              if (
                style.objectFit !== "cover" ||
                img.clientWidth !== img.clientHeight
              )
                throw Error("Unsupported avatar fit");
              return { url: img.src, size: img.clientWidth, alt: img.alt };
            }),
          );
          // The same avatar can appear more than once with a missing image between.
          const positions = await main
            .locator("[data-slot=avatar-image],[data-slot=avatar-fallback]")
            .evaluateAll((ns) => ns.map((n) => n.tagName === "IMG"));
          fallback = true;
          await page.evaluate(async (id) => {
            window.show(id, id + "-fallback");
            await Promise.allSettled(window.loads.map((img) => img.decode()));
            await document.fonts.ready;
          }, id);
          await settle(page);
          const tree = await main.evaluate(inspect);
          geometry(tree, tree, tree.bounds, tree.bounds);
          const [view] = tree.children;
          const nodes = flat(view);
          const boxes = nodes.filter((n) => n.slot === "avatar-fallback");
          if (boxes.length !== positions.length || tree.children.length !== 1)
            throw Error("Missing avatar fallback");
          let index = 0;
          for (const [i, box] of boxes.entries()) {
            if (!positions[i]) continue;
            const img = images[index++];
            const { bytes, digest } = await photo(img.url);
            const pixels = await page.evaluate(
              async ({ source, size }) => {
                const image = document.createElement("img");
                image.src = "data:image/jpeg;base64," + source;
                await image.decode();
                const canvas = document.createElement("canvas");
                canvas.width = canvas.height = size;
                const ctx = canvas.getContext("2d");
                const side = Math.min(image.width, image.height);
                ctx.drawImage(
                  image,
                  (image.width - side) / 2,
                  (image.height - side) / 2,
                  side,
                  side,
                  0,
                  0,
                  size,
                  size,
                );
                return btoa(
                  String.fromCharCode(
                    ...ctx.getImageData(0, 0, size, size).data,
                  ),
                );
              },
              { source: bytes.toString("base64"), size: img.size },
            );
            if (box.bounds[2] !== img.size || box.bounds[3] !== img.size)
              throw Error("Avatar changed dimensions");
            box.photo = { ...img, digest, pixels };
            box.unsupported.push(
              "EditableImage unavailable uses upstream fallback",
            );
          }
          if (index !== count) throw Error("Unexpected photo count");
          const paints = await main.evaluate((root) => {
            const canvas = document.createElement("canvas"),
              ctx = canvas.getContext("2d");
            function rgba(color) {
              ctx.clearRect(0, 0, 1, 1);
              ctx.fillStyle = color;
              ctx.fillRect(0, 0, 1, 1);
              return [...ctx.getImageData(0, 0, 1, 1).data];
            }
            const bg = rgba(getComputedStyle(document.body).backgroundColor);
            return {
              bg,
              items: [...root.querySelectorAll("*")]
                .filter((n) => n instanceof HTMLElement)
                .map((n) => {
                  const s = getComputedStyle(n);
                  const cut = s.maskComposite.includes("subtract")
                    ? parseFloat(s.maskSize.split(",")[1])
                    : 0;
                  return {
                    cut,
                    ring:
                      s.outlineStyle === "solid"
                        ? {
                            width: parseFloat(s.outlineWidth),
                            color: rgba(s.outlineColor),
                          }
                        : undefined,
                  };
                }),
            };
          });
          const html = nodes.filter(
            (n) => n.tag !== "svg" && n.tag !== "#text",
          );
          if (html.length !== paints.items.length)
            throw Error("Unexpected avatar markup");
          for (const [i, n] of html.entries()) {
            const { ring, cut } = paints.items[i];
            if (ring) n.style.ring = ring;
            if (cut) n.cut = cut;
            if (n.slot === "avatar-fallback") n.style.inlineText = false;
            if (n.text && n.slot === "span") n.style.inlineText = true;
            n.children = n.children.filter((c) => !c.screenReaderOnly);
          }
          await attachIcons(main, view);
          const hints = nodes.filter((n) => n.slot === "tooltip-trigger");
          for (const [i, n] of hints.entries()) {
            await main.locator("[data-slot=tooltip-trigger]").nth(i).hover();
            n.tip = await readTip(page, id, inspect);
            n.action = i + 1;
            n.hot = await main
              .locator("[data-slot=tooltip-trigger]")
              .nth(i)
              .evaluate(inspect);
            n.down = n.hot;
            await page.mouse.move(365, 610);
            await page
              .locator("[data-slot=tooltip-popup]")
              .waitFor({ state: "detached" });
          }
          if (view.slot === "avatar-group") {
            // CSS cuts each covered disc around the one above it. Paint back
            // to front with a background-coloured stroke on the foreground disc.
            if (!view.children[0].cut) view.children.reverse();
            for (const [i, n] of view.children.entries()) {
              const diameter = n.bounds[2];
              n.stack = i + 1;
              n.style.radius = n.children[0].style.radius = diameter / 2;
              if (i) {
                const gap = (view.children[i - 1].cut - diameter) / 2;
                if (!(gap > 0)) throw Error("Unsupported avatar mask");
                n.style.ring = { width: gap, color: paints.bg };
              }
            }
            view.unsupported.push("mask gap assumes opaque page background");
          }
          for (const [i, n] of view.children.entries())
            if (!n.stack) n.stack = i + 1;
          const group = { views: [view], kind: "static" };
          if (["a", "button"].includes(view.tag)) {
            view.action = 1;
            const el = main.locator("a,button");
            if (view.tag === "a") {
              group.href = await el.getAttribute("href");
              group.kind = "link";
            }
            await el.hover();
            await settle(page);
            view.hot = await el.evaluate(inspect);
            await page.mouse.down();
            await settle(page);
            view.down = await el.evaluate(inspect);
            await page.mouse.move(365, 610);
            await page.mouse.up();
            view.unsupported.push("native keyboard focus and navigation");
          }
          out[key][id] = group;
        } catch (e) {
          throw Error(id + " " + key + " " + (error ?? e).stack);
        }
    } finally {
      await page.close();
    }
  }
  await Promise.all(Object.keys(out).map(mode));
}
