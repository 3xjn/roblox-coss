import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// rbxtsc tracks TS inputs, but not the transformer's lookup table or
// deleted Luau output. Trust its incremental state only as a matching set.
export function buildCache(root, action) {
  const info = join(root, "dist/tsconfig.tsbuildinfo");
  const stamp = join(root, "dist/native-compile.sha256");
  const out = join(root, "dist/out");
  if (action !== "prepare" && action !== "record")
    throw Error("Expected prepare or record");
  if (!existsSync(info)) {
    if (action === "record")
      throw Error("rbxtsc did not emit build information");
    return;
  }
  const hash = createHash("sha256");
  function add(file) {
    const content = readFileSync(file);
    hash.update(JSON.stringify([file, content.length])).update(content);
  }
  add(info);
  for (const path of [
    "tsconfig.json",
    "package-lock.json",
    "tools/inline.cjs",
    "dist/classes.json",
  ])
    add(join(root, path));
  if (existsSync(out))
    for (const path of readdirSync(out, { recursive: true })
      .filter((p) => p.endsWith(".luau"))
      .sort())
      add(join(out, path));
  const key = hash.digest("hex");
  if (action === "record") writeFileSync(stamp, key);
  else {
    const valid = existsSync(stamp) && readFileSync(stamp, "utf8") === key;
    // A failed or interrupted run must not bless partially written outputs.
    rmSync(stamp, { force: true });
    if (!valid) rmSync(info);
    return valid;
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  buildCache(process.cwd(), process.argv[2]);
