import Particle from "particle";
import { useCheckboxGroupParent } from "../node_modules/@base-ui/react/checkbox-group/useCheckboxGroupParent.mjs";
import { start, snapshot, useState } from "./check-hooks.mjs";
export function run(state, click) {
  start(state);
  const controls = [],
    marks = [];
  function walk(node, group) {
    if (node == null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((child) => walk(child, group));
      return;
    }
    const { type, props: p } = node;
    if (type === "CheckboxGroup") {
      const [local, set] = useState(p.defaultValue ?? []);
      const value = p.value ?? local;
      const update = p.onValueChange ?? set;
      group = p.allValues
        ? useCheckboxGroupParent({
            value,
            allValues: p.allValues,
            onValueChange: update,
          })
        : { value, update };
    }
    if (type === "Checkbox") {
      const checked = group.value?.includes(p.value);
      const binding = p.parent
        ? group.getParentProps()
        : group.getChildProps
          ? group.getChildProps(p.value)
          : {
              checked,
              onCheckedChange: (on) =>
                group.update(
                  on
                    ? [...group.value, p.value]
                    : group.value.filter((v) => v !== p.value),
                ),
            };
      marks.push(
        binding.indeterminate || p.indeterminate
          ? "mixed"
          : binding.checked
            ? "true"
            : "false",
      );
      controls.push(() => {
        if (!p.disabled)
          binding.onCheckedChange(!binding.checked, { isCanceled: false });
      });
    }
    walk(p.children, group);
  }
  walk(Particle());
  if (click !== undefined) controls[click]();
  return { marks, state: snapshot() };
}
