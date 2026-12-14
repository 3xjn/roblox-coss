import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { readFileSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { app, globals, registry } from "./registry.mjs";

export function themeSheet() {
  const user = readFileSync(process.env.COSS_THEME || "theme.css", "utf8");
  const base = readFileSync(globals, "utf8");
  const docs = readFileSync(resolve(app, "app/globals.css"), "utf8");
  const token = '@import "@coss/ui/globals.css";';
  if (!docs.includes(token)) throw Error("Upstream theme import changed");
  // The probes run outside the Next app shell. Apply the same page tokens.
  const shell =
    "@layer base { body { @apply bg-background text-foreground; } }";
  return [docs.replace(token, () => base), shell, user].join("\n");
}

export async function fonts() {
  // Use Studio's installed faces for text-dependent browser measurements.
  let fontDir = process.env.ROBLOX_FONT_DIR;
  if (!fontDir && process.env.LOCALAPPDATA) {
    const versions = resolve(process.env.LOCALAPPDATA, "Roblox/Versions");
    for (const version of await readdir(versions)) {
      const path = resolve(versions, version, "content/fonts");
      if (
        (await readdir(path).catch(() => [])).includes("BuilderSans-Medium.otf")
      ) {
        fontDir = path;
        break;
      }
    }
  }
  if (!fontDir)
    throw Error("Set ROBLOX_FONT_DIR to Studio's content/fonts directory");
  let faces = "";
  for (const [weight, name] of [
    [400, "Regular"],
    [500, "Medium"],
    [700, "Bold"],
  ]) {
    const bytes = await readFile(
      resolve(fontDir, "BuilderSans-" + name + ".otf"),
    );
    faces +=
      "@font-face{font-family:BuilderSans;font-weight:" +
      weight +
      ";src:url(data:font/otf;base64," +
      bytes.toString("base64") +
      ")}";
  }

  const mono = await readFile(resolve(fontDir, "RobotoMono-Regular.ttf"));
  faces +=
    "@font-face{font-family:RobotoMono;font-weight:400;src:url(data:font/ttf;base64," +
    mono.toString("base64") +
    ")}";
  return faces;
}

export async function browserBundle(all, render) {
  const bundle = await build({
    tsconfigRaw: { compilerOptions: { jsx: "react-jsx" } },
    stdin: {
      contents: `import {createRoot} from "react-dom/client";
 ${all.map((n, i) => "import P" + i + ' from "@/registry/default/particles/' + n + '"').join(";\n")}
 const items={${all.map((n, i) => JSON.stringify(n) + ":P" + i).join(",")}};
${render}`,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    metafile: true,
    jsx: "automatic",
    alias: { "@": app },
    define: { "process.env": JSON.stringify({ NODE_ENV: "production" }) },
  });
  const inputs = Object.keys(bundle.metafile.inputs).filter((x) =>
    resolve(x).startsWith(registry),
  );
  const scanner = new Scanner({});
  const candidates = scanner.scanFiles(
    inputs.map((f) => ({ content: readFileSync(f, "utf8"), extension: "tsx" })),
  );
  const tw = await compile(themeSheet(), {
    base: process.cwd(),
    onDependency() {},
  });
  const css = tw.build(candidates);

  return { css, code: bundle.outputFiles[0].text };
}

export function documentHTML(mode, faces, css) {
  return (
    '<!doctype html><html class="' +
    mode +
    '"><style>' +
    faces +
    css +
    "html{--font-sans:BuilderSans;--font-mono:RobotoMono,monospace;font-family:BuilderSans;background:var(--background);color:var(--foreground)}</style><main></main></html>"
  );
}

export async function settle(page) {
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    for (const anim of document.getAnimations())
      if (anim.effect.getTiming().iterations !== Infinity) anim.finish();
  });
}
