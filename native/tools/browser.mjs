import { build } from "esbuild";
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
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

// Match packages/ui/src/fonts/index.ts in the pinned application. The
// reference must not inherit platform font substitutions from the renderer.
export async function fonts() {
  const root = resolve(app, "../../packages/ui/src/fonts");
  const faces = await Promise.all(
    [
      ["CalSans", "CalSansVF", "400 700", "normal"],
      ["CalSans", "CalSansVF-Italic", "400 700", "italic"],
      ["PaperMono", "PaperMono-Regular", "400", "normal"],
    ].map(async ([family, file, weight, style]) => {
      const data = await readFile(resolve(root, file + ".woff2"));
      if (data.toString("ascii", 0, 4) !== "wOF2")
        throw Error("Invalid upstream font " + file);
      return (
        "@font-face{font-family:" +
        family +
        ";font-weight:" +
        weight +
        ";font-style:" +
        style +
        ";src:url(data:font/woff2;base64," +
        data.toString("base64") +
        ") format('woff2')}"
      );
    }),
  );
  return faces.join("");
}
export const typography =
  "html{--font-sans:CalSans;--font-mono:PaperMono,monospace;font-family:var(--font-sans)}";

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
    typography +
    "html{background:var(--background);color:var(--foreground)}</style><main></main></html>"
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
