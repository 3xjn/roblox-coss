// Minimal hook storage for an isolated evaluation of one click. A fresh
// render starts from a previously recorded snapshot, so callbacks are current.

export const jsx = (type, props) => ({ type, props }),
  jsxs = jsx;
export const Checkbox = "Checkbox",
  CheckboxGroup = "CheckboxGroup",
  Label = "Label",
  FieldItem = "FieldItem",
  Field = "Field",
  FieldLabel = "FieldLabel",
  Fieldset = "Fieldset",
  FieldsetLegend = "FieldsetLegend",
  Form = "Form",
  Button = "Button";
export const useStableCallback = (f) => f,
  useCallback = (f) => f,
  useMemo = (f) => f(),
  EMPTY_ARRAY = [];
let cells, index;
export function start(state) {
  cells = state.slice();
  index = 0;
}
export function snapshot() {
  return cells.map((v) => (Array.isArray(v) ? v.slice().sort() : v));
}
export function useState(value) {
  const i = index++;
  if (i >= cells.length)
    cells[i] = typeof value === "function" ? value() : value;
  return [
    cells[i],
    (next) => {
      cells[i] = typeof next === "function" ? next(cells[i]) : next;
    },
  ];
}
export function useRef(value) {
  const [v, set] = useState(value);
  return {
    get current() {
      return v;
    },
    set current(next) {
      set(next);
    },
  };
}
