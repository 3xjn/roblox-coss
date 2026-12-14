use super::{example_name, Sheet, Value};
use std::fmt::Write;

fn contains_switch(n: &Value) -> bool {
    n["slot"] == "switch"
        || n["children"]
            .as_array()
            .is_some_and(|children| children.iter().any(contains_switch))
}
impl Sheet {
    fn binary_node(&mut self, nodes: Vec<&Value>, hot: Vec<&Value>, labelled: bool, root: bool) {
        let n = nodes[0];
        if n.get("submit").is_some() {
            self.node(nodes, vec![], &[], false);
            return;
        }
        let slot = n["slot"].as_str().unwrap();
        let is_label = n["tag"] == "label";
        let target = is_label || (!labelled && matches!(slot, "toggle" | "checkbox" | "switch"));
        let id = self.slot(&nodes, &hot);
        let kind = match slot {
            "switch" => "Track",
            "switch-thumb" => "Thumb",
            _ => "Region",
        };
        let name = match slot {
            "checkbox-indicator" => "Check",
            "switch-thumb" => "Thumb",
            _ => slot,
        };
        let mut extra = String::new();
        if root {
            extra.push_str(" order={order}");
        }
        if kind == "Track" {
            write!(
                extra,
                " alternate={{p[{id}][i%2===0?i+1:i-1]}} changed={{changed}}"
            )
            .unwrap();
        }
        writeln!(self.jsx, "<{kind} name={name:?} s={{p[{id}][i]}}{extra}>").unwrap();
        for other in &nodes {
            assert_eq!(other["slot"], slot);
            if slot != "checkbox" {
                assert_eq!(
                    other["children"].as_array().unwrap().len(),
                    n["children"].as_array().unwrap().len()
                );
            }
        }
        if slot == "checkbox" {
            // Base UI mounts the indicator only while checked.
            let children: Vec<_> = nodes.iter().filter_map(|n| n["children"].get(0)).collect();
            if let Some(indicator) = children.first() {
                assert_eq!(indicator["slot"], "checkbox-indicator");
                self.jsx.push_str("{checked&&");
                let items = nodes
                    .iter()
                    .map(|n| n["children"].get(0).unwrap_or(indicator))
                    .collect::<Vec<_>>();
                self.binary_node(items.clone(), items, true, false);
                self.jsx.push_str("}");
            }
        } else {
            for j in 0..n["children"].as_array().unwrap().len() {
                self.binary_node(
                    nodes.iter().map(|n| &n["children"][j]).collect(),
                    hot.iter().map(|n| &n["children"][j]).collect(),
                    labelled || is_label,
                    false,
                );
            }
        }
        if target {
            self.jsx.push_str("<Hit/>");
        }
        writeln!(self.jsx, "</{kind}>").unwrap();
    }

    pub(super) fn binaries(&mut self, groups: &Value) {
        let mut list = vec![];
        for (id, group) in groups.as_object().unwrap() {
            let label = example_name(id);
            let states = group["states"].as_array().unwrap();
            let info = group["info"].as_array().unwrap();
            let multi = info.len() > 1;
            writeln!(self.jsx,"export function {label}({{order}}:{{order?:number}}){{const p=tables[React.useContext(Context).mode]();return (").unwrap();
            if multi {
                let outer = self.slot(&[&states[0]["layouts"][0]], &[]);
                writeln!(
                    self.jsx,
                    "<Region name='Group' order={{order}} s={{p[{outer}][0]}}>"
                )
                .unwrap();
            }
            for (j, control) in info.iter().enumerate() {
                let mut nodes = vec![];
                let mut hot = vec![];
                for l in 0..group["widths"].as_array().unwrap().len() {
                    for s in states {
                        let view = &s["layouts"][l];
                        nodes.push(if multi { &view["children"][j] } else { view });
                        hot.push(&s["hover"][j]);
                    }
                }
                writeln!(self.jsx,"<Binary key='Control{j}' order={{order}} stretch={{{}}} initial={{{}}} disabled={{{}}} rules={{p[{}]}} render={{(i,checked,changed)=>",contains_switch(nodes[0]),control["checked"],control["disabled"],self.slots.len()).unwrap();
                self.binary_node(nodes, hot, false, !multi);
                self.jsx.push_str("}/>\n");
            }
            if multi {
                self.jsx.push_str("</Region>");
            }
            self.jsx.push_str(");}\n");
            list.push(format!("[{id:?},{label}]"));
        }
        writeln!(self.jsx,"export const binaryExamples:[string,React.FunctionComponent<{{order?:number}} >][]=[{}];",list.join(",")).unwrap();
    }
}
