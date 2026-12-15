import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

// Route a Field wrapper to its embedded control's compiler only when the
// registry contains exactly that control and its structural dependencies.
export function wrapsField(inventory, id, control) {
  if (!/^p-field-\d+$/.test(id)) return false;
  const components = inventory.examples[id].components;
  return (
    components.includes(control) &&
    components.every(
      (c) =>
        c === control ||
        c === "field" ||
        c === "fieldset" ||
        (control === "checkbox-group" && c === "checkbox"),
    )
  );
}

export const revision = "30e2d2bc4fdfa71087dd9d14cb309323023e7fd2";
const checkout = resolve("tools/target", revision);
export const registry = resolve(checkout, "apps/ui/registry/default");
export const globals = resolve(checkout, "packages/ui/src/styles/globals.css");
export const app = resolve(checkout, "apps/ui");
const dirs = ["ui", "particles", "hooks", "lib", "base-ui"].map(
  (x) => "apps/ui/registry/default/" + x,
);
const paths = [
  ...dirs,
  "packages/ui/src/styles",
  "packages/ui/src/fonts",
  "apps/ui/app/globals.css",
  "apps/ui/app/particles/particle-card.tsx",
  "apps/ui/lib/utils.ts",
  "apps/ui/registry/default/chat-demo/chat-demo-emoji.ts",
  "LICENSE",
];
function git(...args) {
  return execFileSync("git", ["-C", checkout, ...args], {
    encoding: "utf8",
  }).trim();
}
// Expressions, render props and event handlers need behavior lowering.
// Only accept uncontrolled, single-editor trees. The native adapter handles
// label association, but cannot provide a browser file picker or JS callbacks.
function editorPlan(ast, id) {
  if (id === "p-field-18") return "registration";
  if (id === "p-input-group-27") return "code";
  if (id === "p-textarea-6") return "messageForm";
  if (id === "p-form-1") return "emailForm";
  if (id === "p-form-2") return "profileForm";
  if (id === "p-field-2") return "plain";
  if (id === "p-field-5") return "validity";
  if (/^p-composer-(1|2|4|5|6|7|8|9|10|11|12|13)$/.test(id)) return "composer";
  if (id === "p-group-2" || id === "p-input-group-8") return "copy";
  if (id === "p-group-12") return "tips";
  // Only single-line informational popovers can use the hint surface.
  if (["p-input-8", "p-input-group-7", "p-input-group-12"].includes(id))
    return "tips";
  if (!/^p-(input|input-group|textarea|field|fieldset)-\d+$/.test(id)) return;
  if (id === "p-input-9" || id === "p-input-group-26") return "password";
  if (id === "p-input-group-23") return "search";
  if (id === "p-input-group-19") return "format";
  if (id === "p-field-4" || id === "p-field-6") return "email";
  if (id === "p-textarea-12") return "plain";
  // Dynamic examples have dedicated state adapters checked by the browser driver.
  if (["p-input-18", "p-input-group-24", "p-textarea-11"].includes(id))
    return "counter";
  if (id === "p-input-group-22") return "clear";
  let count = 0,
    hints = false,
    groupedTextarea = false;
  const unsupported = ts.forEachChild(ast, function visit(node) {
    if (ts.isCallExpression(node) && node.expression.getText(ast) !== "useId")
      return true;
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(ast);
      if (name === "TooltipTrigger") hints = true;
      else if (name === "InputGroupTextarea") {
        count++;
        groupedTextarea = true;
      } else if (["Input", "Textarea", "InputGroupInput"].includes(name))
        count++;
      else if (
        ![
          "div",
          "span",
          "Label",
          "Field",
          "FieldLabel",
          "FieldDescription",
          "Fieldset",
          "FieldsetLegend",
          "InputGroup",
          "Tooltip",
          "TooltipProvider",
          "TooltipPopup",
          "InputGroupText",
          "InputGroupAddon",
          "Group",
          "Spinner",
          "Kbd",
          "Badge",
          "Button",
        ].includes(name) &&
        !name.endsWith("Icon")
      )
        return true;
      for (const attr of node.attributes.properties) {
        if (!ts.isJsxAttribute(attr)) return true;
        const key = attr.name.getText(ast);
        if (/^on[A-Z]/.test(key) || key === "value") return true;
        if (
          key === "type" &&
          !["text", "email", "search"].includes(attr.initializer?.text)
        )
          return true;
      }
    }
    return ts.forEachChild(node, visit);
  });
  if (unsupported) return;
  if (count === 1 && hints) return "tips";
  if (groupedTextarea) return;
  if (count === 1) return "plain";
  if (count === 2 && id === "p-fieldset-1") return "fieldset";
}

function literalControl(ast) {
  const fn = ast.statements.find(
    (n) =>
      ts.isFunctionDeclaration(n) &&
      n.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword),
  );
  if (fn?.body?.statements.length !== 1) return;
  const stmt = fn.body.statements[0];
  if (!ts.isReturnStatement(stmt) || !stmt.expression) return;
  let root = stmt.expression;
  while (ts.isParenthesizedExpression(root)) root = root.expression;
  if (!ts.isJsxElement(root)) return;
  const tag = root.openingElement.tagName.getText(ast);
  if (!["Button", "Badge"].includes(tag)) return;
  function staticChild(node) {
    if (ts.isJsxText(node)) return true;
    if (!ts.isJsxSelfClosingElement(node) && !ts.isJsxElement(node))
      return false;
    const open = ts.isJsxElement(node) ? node.openingElement : node;
    const name = open.tagName.getText(ast);
    if (
      node !== root &&
      !["span", "div", "h3", "p", "Kbd", "KbdGroup", "Badge"].includes(name) &&
      !name.endsWith("Icon")
    )
      return false;
    return (
      open.attributes.properties.every(
        (a) =>
          ts.isJsxAttribute(a) &&
          [
            "className",
            "size",
            "variant",
            "disabled",
            "aria-hidden",
            "aria-label",
          ].includes(a.name.getText(ast)) &&
          (!a.initializer || ts.isStringLiteral(a.initializer)),
      ) &&
      (ts.isJsxSelfClosingElement(node) || node.children.every(staticChild))
    );
  }
  if (staticChild(root)) return tag;
}

export function source() {
  mkdirSync(checkout, { recursive: true });
  if (!existsSync(resolve(checkout, ".git"))) git("init", "-q");
  if (!existsSync(globals)) {
    git("config", "core.autocrlf", "false");
    git("sparse-checkout", "set", "--no-cone", ...paths.map((p) => "/" + p));
    git(
      "fetch",
      "--no-tags",
      "--depth=1",
      "--filter=blob:none",
      "https://github.com/cosscom/ui.git",
      revision,
    );
    git("checkout", "--detach", revision);
  }
  if (paths.some((p) => !existsSync(resolve(checkout, p)))) {
    git("sparse-checkout", "set", "--no-cone", ...paths.map((p) => "/" + p));
  }
  if (
    git("rev-parse", "HEAD") !== revision ||
    git("status", "--porcelain", "--untracked-files=all", "--", ...paths)
  )
    throw Error("Modified Coss snapshot: " + checkout);
  const files = git("ls-tree", "-r", "--name-only", "HEAD", ...dirs).split(
    "\n",
  );
  const inventory = { revision, components: [], examples: {} };
  for (const path of files) {
    const name = path
      .split("/")
      .at(-1)
      .replace(/\.tsx$/, "");
    if (path.includes("/ui/registry/default/ui/"))
      inventory.components.push(name);
    if (!path.includes("/particles/")) continue;
    const code = readFileSync(resolve(checkout, path), "utf8");
    const ast = ts.createSourceFile(
      path,
      code,
      ts.ScriptTarget.Latest,
      false,
      ts.ScriptKind.TSX,
    );
    if (ast.parseDiagnostics.length)
      throw Error("Invalid registry source: " + path);
    const deps = ast.statements
      .filter(ts.isImportDeclaration)
      .map((n) => n.moduleSpecifier.text);
    inventory.examples[name] = {
      literalControl: literalControl(ast),
      editorPlan: editorPlan(ast, name),
      components: deps
        .filter((d) => d.startsWith("@/registry/default/ui/"))
        .map((d) => d.split("/").at(-1)),
      dependencies: deps.filter((d) => !d.startsWith("@/registry/default/ui/")),
    };
  }
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/registry.json", JSON.stringify(inventory, null, 2));
  console.log(
    "Coss registry",
    revision,
    inventory.components.length,
    "components,",
    Object.keys(inventory.examples).length,
    "examples",
  );
  return inventory;
}
