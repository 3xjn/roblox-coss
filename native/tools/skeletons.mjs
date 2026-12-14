import { browserBundle, documentHTML, settle } from "./browser.mjs";
import { embedAvatar } from "./avatars.mjs";
import { geometry } from "./tabs.mjs";

const flat = (n) => [n, ...n.children.flatMap(flat)];
export async function captureSkeletons(
  browser,
  faces,
  inventory,
  inspect,
  attachIcons,
  out,
) {
  const ids = Object.keys(inventory.examples).filter((n) =>
    n.startsWith("p-skeleton-"),
  );
  if (!ids.length) return;
  const { code, css } = await browserBundle(
    ids,
    `
    import {flushSync} from "react-dom";
    const root=createRoot(document.querySelector("main"));
    window.Image=class extends Image {
      set src(url){if(!url.startsWith("https:")){super.src=url;return}window.photos.push({url,alt:this.alt});super.src="data:,"}
      get src(){return super.src}
    };
    window.show=id=>{
      window.photos=[];window.tasks=[];
      const Demo=items[id],native=window.setTimeout;
      window.setTimeout=(fn,ms,...args)=>{
        if(ms>=1000){window.tasks.push({ms,run:()=>flushSync(()=>fn(...args))});return -window.tasks.length}
        return native(fn,ms,...args)
      };
      try{flushSync(()=>root.render(<Demo key={id}/>))}finally{window.setTimeout=native}
    };
  `,
  );
  await Promise.all(
    Object.entries(out).map(async ([mode, groups]) => {
      const page = await browser.newPage({
        viewport: { width: mode.endsWith("compact") ? 390 : 1024, height: 700 },
      });
      try {
        page.setDefaultTimeout(3000);
        await page.setContent(
          documentHTML(mode.startsWith("dark") ? "dark" : "light", faces, css),
        );
        await page.addScriptTag({ content: code });
        const main = page.locator("main"),
          root = main.locator(":scope > div");
        for (const id of ids) {
          await page.evaluate(async (id) => {
            window.show(id);
            await document.fonts.ready;
          }, id);
          await settle(page);
          const animation = await main
            .locator("[data-slot=skeleton]")
            .first()
            .evaluate((node) => {
              const style = getComputedStyle(node);
              const [animation] = node.getAnimations();
              const timing = animation.effect.getTiming(),
                frames = animation.effect.getKeyframes();
              const gradient = style.backgroundImage.match(
                /^linear-gradient\(([\d.]+)deg, rgba\(0, 0, 0, 0\) ([\d.]+)%, (.+), rgba\(0, 0, 0, 0\) ([\d.]+)%\)$/,
              );
              if (
                !gradient ||
                style.backgroundAttachment !== "fixed" ||
                style.backgroundSize !== "200% 100%" ||
                timing.iterations !== Infinity ||
                timing.easing !== "linear" ||
                frames.at(-1).backgroundPositionX !== "-200%"
              )
                throw Error(
                  "Unsupported skeleton sweep " + style.backgroundImage,
                );
              const ctx = document.createElement("canvas").getContext("2d");
              ctx.fillStyle = gradient[3];
              ctx.fillRect(0, 0, 1, 1);
              return {
                angle: Number(gradient[1]) - 90,
                start: Number(gradient[2]) / 100,
                end: Number(gradient[4]) / 100,
                color: [...ctx.getImageData(0, 0, 1, 1).data],
                period: timing.duration / 1000,
                delay: timing.delay / 1000,
              };
            });
          const read = async (width) => {
            await main.evaluate((el, w) => {
              el.style.width = w + "px";
              window.scrollTo(0, 0);
            }, width);
            return root.evaluate(inspect);
          };
          const maxWidth = (await read(520)).bounds[2];
          async function view() {
            const tree = await read(maxWidth),
              other = await read(300);
            geometry(tree, other, [0, 0, maxWidth, 700], [0, 0, 300, 700]);
            await main.evaluate(
              (el, w) => (el.style.width = w + "px"),
              maxWidth,
            );
            await attachIcons(main, tree);
            return tree;
          }
          const first = await view();
          for (const n of flat(first))
            if (n.slot === "skeleton") n.sweep = animation;
          first.unsupported.push(
            "fixed gradient sampling and avatar text clipping",
          );
          const group = (groups[id] = {
            kind: "skeleton",
            maxWidth,
            animation,
            views: [first],
            delays: [],
          });
          const timers = await page.evaluate(() =>
            window.tasks.map((t) => t.ms),
          );
          if (!timers.length) {
            if (id !== "p-skeleton-2") throw Error("Missing reveal timers");
            continue;
          }
          if (timers.length !== first.children.length)
            throw Error("Unexpected row timers");
          for (const [i, ms] of timers.entries()) {
            await page.evaluate((i) => window.tasks[i].run(), i);
            await settle(page);
            const row = root.locator(":scope > div").nth(i);
            await row.locator("[data-slot=avatar-fallback]").waitFor();
            group.delays.push(ms / 1000);
          }
          const loaded = await view();
          const photos = await page.evaluate(() => window.photos);
          if (photos.length !== timers.length)
            throw Error("Unexpected skeleton images " + photos.length);
          for (const [i, row] of loaded.children.entries()) {
            // The follower suffix is CSS-hidden on compact screens. Reading
            // textContent there would resurrect it. It shares its parent's
            // paint, so compile the visible inline run as one native label.
            const count = flat(row).find(
              (n) =>
                n.tag === "div" &&
                n.children[0]?.tag === "svg" &&
                n.children[1]?.tag === "span",
            ).children[1];
            count.text = await root
              .locator(":scope > div")
              .nth(i)
              .locator("svg + span")
              .innerText();
            count.children = [];
            const all = flat(row);
            const avatar = all.find((n) => n.slot === "avatar-fallback");
            await embedAvatar(page, avatar, {
              ...photos[i],
              size: avatar.bounds[2],
            });
            const button = all.find((n) => n.tag === "button");
            const target = main.locator("button").nth(i);
            button.action = i + 1;
            await target.hover();
            await settle(page);
            button.hot = await target.evaluate(inspect);
            await page.mouse.down();
            await settle(page);
            button.down = await target.evaluate(inspect);
            await page.mouse.move(1, 600);
            await page.mouse.up();
          }
          group.views.push(loaded);
        }
      } finally {
        await page.close();
      }
    }),
  );
}
