import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const { cases, views } = JSON.parse(readFileSync("dist/schedules.json"));
const layouts = {};
function times(node) {
  if (node.slot === "combobox-trigger") return [node.bounds];
  return node.children.flatMap(times);
}
for (const [mode, groups] of Object.entries(views)) {
  const rows = (layouts[mode] = {});
  for (const [id, view] of Object.entries(groups)) {
    rows[id] = {
      width: view.bounds[2],
      time: view.popups.time.bounds,
      copy: view.popups.copy.bounds,
      days: view.children.map((row) => {
        const [label, body] = row.children;
        const [add, copy] = body.children[1].children;
        const [start, finish] = times(body);
        return {
          row: row.bounds,
          track: label.children[0].bounds,
          add: add.bounds,
          copy: copy.bounds,
          start,
          finish,
        };
      }),
    };
  }
}
function run(test, name, data, args = []) {
  const input =
    "local " +
    name +
    '=game:GetService("HttpService"):JSONDecode([=[' +
    JSON.stringify(data) +
    "]=])\n" +
    readFileSync("tests/" + test + ".luau", "utf8");
  execFileSync(
    "stud",
    [
      "exec",
      "-p",
      "dist/native.rbxlx",
      "--play",
      "--timeout",
      "150s",
      ...args,
      "-",
    ],
    { input, stdio: ["pipe", "inherit", "inherit"] },
  );
}
if (!process.argv.includes("--views")) run("schedules", "cases", cases);
run("schedule-views", "layouts", layouts, ["--snap", "dist/schedule.png"]);
